import { type Methods, methodsReplace } from './methodsReplace'

export type Alert = typeof alert

/**
 * Replaces window.alert by a call of handler, which gets the alert from before and the message, so that the handler
 * decides what to show. Returns a function that ends the replacement.
 * Replacements can overlap and end in any order. The last one gets the calls, and the alert that its handler gets
 * passes them to the one before it. After the end of all of them the page has its original alert again
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- The DOM types give the message of alert the type any, and
   unknown would reject a handler that takes a string */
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
