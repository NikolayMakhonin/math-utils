import { type Methods, methodsReplace } from './methodsReplace'

export type Alert = typeof alert

/**
 * Replaces window.alert, so that every call of it calls handler instead. The handler gets the alert from before the
 * replacement and the message, and decides what to show. Returns a function that ends the replacement.
 * Several replacements can overlap and end in any order. The one that started last gets the calls. The alert that its
 * handler gets passes a call on to the replacement that started before it. When all of them have ended, the page has
 * its original alert again
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- The DOM types give the message of alert the type `any`. With the
   type `unknown`, a handler that takes a string would not fit */
export function alertReplace(
  handler: (alert: Alert, message: any) => void,
): () => void {
  return methodsReplace(
    window,
    ['alert'],
    replacements,
    (methodsPrev, _name, args) => {
      handler(methodsPrev.alert, args[0])
    },
  )
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const replacements: Methods<'alert'>[] = []
