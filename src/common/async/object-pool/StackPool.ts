import { checkPoolCount } from 'src/common/async/pool/checkPoolCount'
import { checkRange } from './checkRange'

/**
 * A store for the free objects of an object pool. It is a stack: the method get takes the objects that the method
 * release has stored last
 */
export interface IStackPool<TObject> {
  /** The stored objects, in the order in which they were stored */
  readonly objects: readonly TObject[]
  /** How many objects are stored */
  readonly size: number

  /**
   * Takes `count` objects out of the store and returns them in the order in which they were stored. If the store holds
   * fewer objects, it takes all of them. Throws unless `count` is an integer >= 0
   */
  get(count: number): TObject[]

  /**
   * Stores the items of the array from the index `start` up to the index `end`, without the item at `end`. The defaults
   * are the start and the end of the array, and an `end` after the end of the array means its end. Skips items that are
   * null or undefined. Throws unless `start` and `end` are integers with 0 <= start <= end
   */
  release(
    objects: readonly TObject[],
    start?: null | number,
    end?: null | number,
  ): void
}

export class StackPool<TObject> implements IStackPool<TObject> {
  readonly #objects: TObject[] = []

  get objects(): readonly TObject[] {
    return this.#objects
  }

  get size(): number {
    return this.#objects.length
  }

  get(count: number): TObject[] {
    checkPoolCount(count, '[StackPool][get]')
    return this.#objects.splice(Math.max(0, this.#objects.length - count))
  }

  release(
    objects: readonly TObject[],
    start?: null | number,
    end?: null | number,
  ): void {
    const startIndex = start ?? 0
    const endIndex = end ?? objects.length
    checkRange(startIndex, endIndex, '[StackPool][release]')
    for (let i = startIndex; i < endIndex; i++) {
      const obj = objects[i]
      if (obj != null) {
        this.#objects.push(obj)
      }
    }
  }
}
