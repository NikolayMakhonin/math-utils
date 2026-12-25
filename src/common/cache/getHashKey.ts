import { sha256 } from 'src/common/crypto'
import { getJsonKey } from './getJsonKey'

/**
 * Like getJsonKey, but every key has 64 characters, however large the value is. The key is the SHA-256 hash of the text
 * that getJsonKey gives, in lowercase hex digits.
 * Throws for a value that JSON cannot hold exactly, such as an object of a class, a function, or NaN
 */
export function getHashKey(value?: unknown): string {
  return sha256(getJsonKey(value))
}
