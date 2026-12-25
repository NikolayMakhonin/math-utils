/**
 * Replaces the methods of target whose names are in the list `names`, so that a call of any of them calls handler
 * instead. Returns a function that ends the replacement.
 * Several replacements can overlap and end in any order. For this, all calls of this function for the same methods have
 * to pass the same array in the argument `replacements`. The array has to be empty before the first of these calls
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
    // Reads methodsReplaced at each call, because the end of the replacement before this one puts another method there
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
    // The methods of the last replacement stand in target. Those of an earlier one stand in the list of methods that
    // the next replacement has replaced and puts back at its end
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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- With unknown[], a method with a typed argument would not fit, such as console.assert with its boolean
  (...args: any[]) => void
>

/**
 * Runs in place of a replaced method. It gets the name and the arguments of this method, and in methodsPrev the methods
 * from before the replacement
 */
type MethodsReplaceHandler<Name extends string> = (
  methodsPrev: Methods<Name>,
  name: Name,
  args: unknown[],
) => void
