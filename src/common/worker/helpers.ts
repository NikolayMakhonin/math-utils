import { type IObservable, type ISubject, Subject } from 'src/common/rx'
import {
  type ErrorSerialized,
  ErrorSerializedType,
  type IMessagePort,
  WorkerError,
  WorkerErrorType,
  WorkerServerResponseType,
} from './types'
import { AbortError } from '@flemist/abort-controller-fast'
import { TimeoutError } from 'src/common/async/timeout/TimeoutError'
import { setOwnProperty } from 'src/common/object/setOwnProperty'

/** True in a dedicated, shared or service web worker; false in a page and outside browsers */
export function isWebWorker(): boolean {
  return (
    typeof WorkerGlobalScope !== 'undefined' &&
    self instanceof WorkerGlobalScope
  )
}

// Errors are serializable out of the box in both Node and browsers,
// but not derived classes and custom properties, so we serialize them manually,
// and in deserialization we restore them.
// The data must also work after JSON, because converterErrorToBuffer keeps errors in this form
export function serializeError(error: any): ErrorSerialized {
  return serializeErrorWithParents(error, [])
}

/** @param parents The errors that hold this one as their cause or in their errors, directly or through other errors */
function serializeErrorWithParents(
  error: any,
  parents: readonly unknown[],
): ErrorSerialized {
  const type = getErrorSerializedType(error)

  if (!(error instanceof Error)) {
    return {
      type,
      // A thrown value that a structured clone cannot take, such as a function,
      // goes as its text, because postMessage would throw for it
      error: canStructuredClone(error) ? error : String(error),
      props: void 0,
    }
  }

  const props: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(error)) {
    // A property that a structured clone cannot take, such as a function,
    // stays behind. With it, postMessage would throw,
    // and the error would not reach the other side
    if (key !== 'cause' && canStructuredClone(value)) {
      setOwnProperty(props, key, value)
    }
  }
  props.name = error.name
  props.message = error.message
  props.stack = error.stack

  // The cause and the errors of an AggregateError take the same form as the error, because a structured clone
  // drops their own properties, such as the code, and JSON also drops their messages.
  // An error inside that is one of the parents is left out, because it would have no end
  const parentsInside = [...parents, error]
  const { cause } = error
  return {
    type,
    // A structured clone also takes the cause of an error, which can hold a function.
    // Without the error, deserializeError builds an error from props
    error: canStructuredClone(error) ? error : null,
    props,
    cause:
      cause == null || parentsInside.includes(cause)
        ? undefined
        : serializeErrorWithParents(cause, parentsInside),
    errors:
      error instanceof AggregateError
        ? error.errors
            .filter(o => !parentsInside.includes(o))
            .map(o => serializeErrorWithParents(o, parentsInside))
        : undefined,
  }
}

function getErrorSerializedType(error: unknown): ErrorSerializedType {
  if (error instanceof WorkerError) {
    return ErrorSerializedType.worker
  }
  if (error instanceof AbortError) {
    return ErrorSerializedType.abort
  }
  if (error instanceof TimeoutError) {
    return ErrorSerializedType.timeout
  }
  if (error instanceof AggregateError) {
    return ErrorSerializedType.aggregate
  }
  return ErrorSerializedType.generic
}

function canStructuredClone(value: unknown): boolean {
  try {
    structuredClone(value)
    return true
  } catch {
    return false
  }
}

export function deserializeError(data: ErrorSerialized) {
  // A value that was no error has no props
  if (data.props == null) {
    return data.error
  }

  let error: any
  switch (data.type) {
    case ErrorSerializedType.abort:
      error = new AbortError(data.props.message, data.props.reason)
      break
    case ErrorSerializedType.timeout:
      error = new TimeoutError(data.props.message)
      break
    case ErrorSerializedType.worker:
      error = new WorkerError(data.props.type, data.props.message)
      break
    case ErrorSerializedType.aggregate:
      error = new AggregateError(
        data.errors!.map(o => deserializeError(o)),
        data.props.message,
      )
      break
    default:
      // A structured clone keeps an error exclusively when it is a real error object.
      // An error that Node.js passes from a worker thread is an object with the prototype
      // of an error, which the clone turns into a plain object without its message
      error =
        data.error instanceof Error ? data.error : new Error(data.props.message)
      break
  }

  for (const key in data.props) {
    if (Object.prototype.hasOwnProperty.call(data.props, key)) {
      try {
        setOwnProperty(error, key, data.props[key])
      } catch {
        // ignore read-only properties
      }
    }
  }
  if (data.cause != null) {
    error.cause = deserializeError(data.cause)
  }

  return error
}

/**
 * Ends a connection that no server will serve, as a server ends it after an error.
 * The client of the port gets the error, then the close of the connection
 */
export function refuseWorkerConnection(
  messagePort: IMessagePort,
  error: unknown,
): void {
  messagePort.postMessage({
    type: WorkerServerResponseType.error,
    error: serializeError(error),
  })
  // The client waits until the connection is set up or closed.
  // The close message tells it that the connection is closed,
  // because in browsers a closed port gives the other port no close event
  messagePort.postMessage({ type: WorkerServerResponseType.close })
  messagePort.close()
}

let workerErrorsSubject: ISubject<WorkerError> | null = null

export function getWorkerFatalErrors(): IObservable<WorkerError> {
  if (workerErrorsSubject == null) {
    workerErrorsSubject = new Subject<WorkerError>({
      startStopNotifier(emit) {
        function onError(event: ErrorEvent) {
          emit(errorEventToWorkerError(event))
        }

        function onUnhandledRejection(event: PromiseRejectionEvent) {
          // In a web worker, a rejection that nothing handles fires no event in the thread
          // that created the worker, while a throw that nothing catches fires the error event
          // of the worker there.
          // So the rejection is thrown again from a timer, where nothing catches it.
          // The throw also fires the error event in the worker, where onError reports it.
          // So this handler reports nothing, and the failure is reported once
          if (isWebWorker()) {
            setTimeout(() => {
              throw event.reason
            })
            return
          }
          emit(
            new WorkerError(
              WorkerErrorType.fatalError,
              `[getWorkerFatalErrors] error: ${event.reason}`,
            ),
          )
        }

        function onClose() {
          emit(
            new WorkerError(
              WorkerErrorType.closed,
              '[getWorkerFatalErrors] worker closed',
            ),
          )
        }

        function onNodeError(error: Error) {
          emit(
            new WorkerError(
              WorkerErrorType.fatalError,
              `[getWorkerFatalErrors] error: ${error.stack ?? error.message}`,
            ),
          )
        }

        // Checks self instead of isWebWorker(), because a page also has self.
        // A page reports uncaught errors through the error and unhandledrejection
        // events of self, as a web worker does
        const hasSelf = typeof self !== 'undefined'
        if (hasSelf) {
          self.addEventListener('error', onError)
          self.addEventListener('unhandledrejection', onUnhandledRejection)
        } else {
          // The monitor lets Node.js end the thread after an uncaught error,
          // as it does by default, because no thread can be trusted
          // after such an error. A listener of uncaughtException
          // or unhandledRejection would keep the thread running.
          // The monitor also gets an unhandled rejection,
          // which Node.js raises as an uncaught error
          process.on('uncaughtExceptionMonitor', onNodeError)
          process.on('beforeExit', onClose)
        }

        function unsubscribe() {
          if (hasSelf) {
            self.removeEventListener('error', onError)
            self.removeEventListener('unhandledrejection', onUnhandledRejection)
          } else {
            process.off('uncaughtExceptionMonitor', onNodeError)
            process.off('beforeExit', onClose)
          }
        }

        return unsubscribe
      },
    })
  }

  return workerErrorsSubject
}

export function errorEventToWorkerError(event: ErrorEvent): WorkerError {
  // A worker whose script fails to load fires a plain Event,
  // which has none of the fields of an ErrorEvent
  let message =
    event.message ||
    '[errorEventToWorkerError] error event without a message,' +
      ' such as a worker fires when its script fails to load'
  if (event.filename) {
    message += `\n${event.filename}:${event.lineno}:${event.colno}`
  }
  const error = event.error
  if (error != null) {
    message += `\n${error.stack ?? error.message ?? error}`
  }
  return new WorkerError(WorkerErrorType.fatalError, message)
}
