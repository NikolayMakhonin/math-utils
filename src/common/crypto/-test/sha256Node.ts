import { createHash } from 'crypto'

/** Calculates the hash by the module crypto of Node.js, so that the tests can compare the hash of sha256 with it */
export function sha256Node(content: string | Uint8Array): string {
  return createHash('sha256').update(content).digest('hex')
}
