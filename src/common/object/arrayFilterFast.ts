/**
 * Like Array.prototype.filter, but returns the same array when every item passes the predicate, so that such a call
 * allocates nothing
 */
export function arrayFilterFast<Item, ItemResult extends Item>(
  arr: Item[],
  predicate: (item: Item) => item is ItemResult,
): ItemResult[]
export function arrayFilterFast<Item>(
  arr: Item[],
  predicate: (item: Item) => boolean,
): Item[]
export function arrayFilterFast<Item>(
  arr: Item[],
  predicate: (item: Item) => boolean,
): Item[] {
  for (let i = 0, len = arr.length; i < len; i++) {
    if (!predicate(arr[i])) {
      const result = arr.slice(0, i)
      for (let j = i + 1; j < len; j++) {
        const item = arr[j]
        // eslint-disable-next-line sonarjs/nested-control-flow -- In the flat forms, a while loop or a for loop with break finds the first item that does not pass, and the filtering loop follows it. They took 9.5% longer on an array of 8 items that all pass
        if (predicate(item)) {
          result.push(item)
        }
      }
      return result
    }
  }
  return arr
}
