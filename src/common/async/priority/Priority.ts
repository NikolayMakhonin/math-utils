/**
 * Like a version number such as 1.2.3, compared by priorityCompare part by part
 * from the first part, the lower first, where a missing part counts as 0.
 * The order is the last part, and parent holds the parts before it.
 * The constructor throws for an order of NaN, which priorityCompare cannot place
 * before or after another order
 */
export class Priority {
  readonly order: number
  readonly parent: Priority | null

  constructor(order: number, parent?: null | Priority) {
    if (Number.isNaN(order)) {
      throw new Error('[Priority][constructor] order should not be NaN')
    }
    this.order = order
    this.parent = parent ?? null
  }

  /** The parts from the last to the first, in a new array at every read */
  get branch(): number[] {
    const branch = [this.order]
    let { parent } = this
    while (parent != null) {
      branch.push(parent.order)
      parent = parent.parent
    }
    return branch
  }
}

/**
 * Like new Priority(order, parent), but an order of null or undefined adds no
 * part, so the result is the parent itself, or null without a parent
 */
export function priorityCreate(
  order: number,
  parent?: null | Priority,
): Priority
export function priorityCreate(
  order: number | null | undefined,
  parent: Priority,
): Priority
export function priorityCreate(
  order: number | null | undefined,
  parent?: null | Priority,
): Priority | null
export function priorityCreate(
  order: number | null | undefined,
  parent?: null | Priority,
): Priority | null {
  if (order == null) {
    return parent ?? null
  }
  return new Priority(order, parent)
}

/**
 * The order of priorities, as a comparator for Array.prototype.sort.
 * Null and undefined count as a priority of 0
 */
export function priorityCompare(
  a: Priority | null | undefined,
  b: Priority | null | undefined,
): number {
  // The parts of a and b that are not compared yet
  let restA = a ?? null
  let restB = b ?? null
  let result = 0
  // The loop can go only from a priority to its parent, so from the last part to
  // the first, and a part that differs replaces the result of the parts after it.
  // The loop ends when both have no parts left, or earlier at a parent that both
  // hold as one object, because the parts that are left are the same then
  while (restA !== restB) {
    if (restA == null || restB == null) {
      // One of them has fewer parts. It gets the missing ones as zeros, because a
      // missing part counts as 0, and the comparison starts again
      return priorityCompare(addZeros(a, restB), addZeros(b, restA))
    }
    if (restA.order !== restB.order) {
      result = restA.order > restB.order ? 1 : -1
    }
    restA = restA.parent
    restB = restB.parent
  }
  return result
}

// The priority with a last part of 0 added for every part of missingParts
function addZeros(
  priority: Priority | null | undefined,
  missingParts: Priority | null,
): Priority | null | undefined {
  let result = priority
  for (let rest = missingParts; rest != null; rest = rest.parent) {
    result = new Priority(0, result)
  }
  return result
}
