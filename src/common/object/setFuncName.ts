import type { FuncAny } from 'src/common/types/common'

/**
 * Gives func another name and returns the same func. The assignment func.name = name cannot do this, because the name
 * of a function is read-only. It stays read-only after the call
 */
export function setFuncName<T extends FuncAny>(func: T, name: string): T {
  NAME_DESCRIPTOR.value = name
  Object.defineProperty(func, 'name', NAME_DESCRIPTOR)
  return func
}

// All calls share this object, because a new one per call would cost 40 bytes.
// This is safe also when func is a Proxy whose code calls setFuncName again while its name changes. The inner call then
// overwrites the value here, but Object.defineProperty has already read the value of the outer call
const NAME_DESCRIPTOR: PropertyDescriptor = { value: '', configurable: true }
