import { Random } from 'src/common/random/Random'
import { randomInt } from 'src/common/random/helpers'

const WORDS = [
  'gzip',
  'cache',
  'value',
  'level',
  'file',
  'name',
  'data',
  'time',
]

/**
 * Gives the UTF-8 bytes of a JSON text with random items, like the data that a cache stores in gzip. The text is at
 * least minLength characters long. The same arguments always give the same bytes
 */
export function createJsonBytes(seed: number, minLength: number): Uint8Array {
  const rnd = new Random(seed)
  const items: unknown[] = []
  let length = 0
  while (length < minLength) {
    const item = {
      id: randomInt(rnd, 0, 1000000),
      name: WORDS[randomInt(rnd, 0, WORDS.length)],
      tags: [WORDS[randomInt(rnd, 0, WORDS.length)]],
      value: randomInt(rnd, 0, 1000) / 10,
    }
    items.push(item)
    length += JSON.stringify(item).length + 1
  }
  return new TextEncoder().encode(JSON.stringify(items))
}
