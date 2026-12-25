/**
 * Like a version number such as 1.2.3. The parts are compared one by one from the first one, so 1.2 is smaller than
 * 1.10. A missing part counts as 0, so 1.2 is equal to 1.2.0.
 * `order` is the last part, and `parent` holds all parts before it.
 * The constructor throws if `order` is NaN, because NaN is neither smaller nor larger than another number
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
 * Compares two priorities, as a comparator for Array.prototype.sort that puts the smallest one first. Null and
 * undefined count as the priority 0
 */
export function priorityCompare(
  a: Priority | null | undefined,
  b: Priority | null | undefined,
): number {
  // The parts of a and b that are not compared yet
  let restA = a ?? null
  let restB = b ?? null
  let result = 0
  // A priority knows only its parent, so the loop goes from the last part to the first. An earlier part outweighs all
  // later ones, so a difference replaces the result that the later parts gave.
  // The loop ends when no parts are left, or when a and b reach one parent object, because the rest is equal then
  while (restA !== restB) {
    if (restA == null || restB == null) {
      // One of the priorities has fewer parts. The comparison starts again with zeros in place of its missing parts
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

// Adds as many parts of 0 to the end of the priority as missingParts has parts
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
