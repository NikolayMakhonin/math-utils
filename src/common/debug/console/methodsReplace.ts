/**
 * Replaces the given methods of target by calls of handler. Returns a function that ends the replacement.
 * All replacements of the same methods must get the same array replacements, which is empty at first. Then they can
 * overlap and end in any order
 */
export function methodsReplace<Name extends string>(
  target: Methods<Name>,
  names: Name[],
  replacements: Methods<Name>[],
  handler: MethodsReplaceHandler<Name>,
): () => void {
  const methodsReplaced = {} as Methods<Name>
  const methodsPrev = {} as Methods<Name>
  for (let i = 0, len = names.length; i < len; i++) {
    const name = names[i]
    methodsReplaced[name] = target[name]
    // Reads the method at each call, because the end of the replacement before this one changes it
    methodsPrev[name] = (...args) => {
      methodsReplaced[name].apply(target, args)
    }
    target[name] = (...args) => {
      handler(methodsPrev, name, args)
    }
  }
  replacements.push(methodsReplaced)

  return () => {
    const index = replacements.indexOf(methodsReplaced)
    if (index < 0) {
      return
    }
    // The methods of this replacement stand in target, or among those that the next replacement puts back
    const isLast = index === replacements.length - 1
    const holder = isLast ? target : replacements[index + 1]
    for (let i = 0, len = names.length; i < len; i++) {
      const name = names[i]
      holder[name] = methodsReplaced[name]
    }
    replacements.splice(index, 1)
  }
}

export type Methods<Name extends string> = Record<
  Name,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- A method that takes a boolean does not fit unknown
  (...args: any[]) => void
>

/** Gets each call of a replaced method: its name, its arguments, and the methods from before the replacement */
type MethodsReplaceHandler<Name extends string> = (
  methodsPrev: Methods<Name>,
  name: Name,
  args: unknown[],
) => void
