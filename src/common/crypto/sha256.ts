import { toHex } from './toHex'

// The code follows the standard of SHA-256 and takes the names `k`, `w`, and `a` to `h` from it. The names that begin
// with sigma, choose, and majority, such as chooseE, stand for the results of its functions sigma, Ch, and Maj
// docs: https://nvlpubs.nist.gov/nistpubs/fips/nist.fips.180-4.pdf
/* eslint-disable id-length, @typescript-eslint/no-magic-numbers -- The names of one letter and the numbers below are those of the standard, or sizes in bits and bytes */

// The standard reads the input in blocks of 64 bytes
const BLOCK_SIZE = 64

// The size of the buffer for the bytes of a text, which all calls share. With a new array for each text, a call took 3
// to 64% longer on texts of 30 to 20000 chars in Node.js 22. The buffer stays in memory after the first call, so its
// size is limited, and a text that could need more bytes gets an array of its own
const TEXT_BYTES_SIZE = 65536

/** The constants and the memory that every call uses again */
type Resources = {
  /** The constants of the standard, one for each of the 64 rounds of computation that it makes over a block */
  k: Int32Array
  /** The words of a block, one for each of these rounds: the 16 words that the block holds, and 48 made from them */
  w: Int32Array
  /** The hash before the first block */
  stateInitial: Int32Array
  /** The hash after the blocks that have been read */
  state: Int32Array
  /** The last one or two blocks: the end of the input with the bytes that the standard adds */
  tail: Uint8Array
  /** The buffer for the bytes of a text, which fill its beginning */
  textBytes: Uint8Array
  encoder: TextEncoder
}

// The object is created at the first call. At module level, an import of the module would create it, which is a side
// effect, while package.json promises that no module has one ("sideEffects": false)
let RESOURCES: Resources | null = null

/** A text stands for its bytes in UTF-8, a view for the bytes that it shows, and null or undefined for no content */
type Sha256Content = null | undefined | string | ArrayBufferView

/**
 * Like crypto.subtle.digest('SHA-256', content), but returns the hash itself instead of a promise, as a Uint8Array of
 * 32 bytes, and takes a text too, as its bytes in UTF-8. Returns null for null and undefined
 */
export function sha256Buffer(content: string | ArrayBufferView): Uint8Array
export function sha256Buffer(content: Sha256Content): Uint8Array | null
export function sha256Buffer(content: Sha256Content): Uint8Array | null {
  if (content == null) {
    return null
  }
  RESOURCES ??= createResources()
  const { state, stateInitial, tail, textBytes, encoder } = RESOURCES

  let bytes: Uint8Array
  let bytesCount: number
  if (typeof content !== 'string') {
    bytes = toBytes(content)
    bytesCount = bytes.length
  } else if (content.length * 3 <= TEXT_BYTES_SIZE) {
    // UTF-8 takes at most 3 bytes per char, so the whole text fits
    bytes = textBytes
    bytesCount = encoder.encodeInto(content, textBytes).written
  } else {
    bytes = encoder.encode(content)
    bytesCount = bytes.length
  }

  // The full blocks are read where they lie, in `bytes`, so that a large input is not copied
  const tailLength = bytesCount % BLOCK_SIZE
  const tailStart = bytesCount - tailLength
  state.set(stateInitial)
  hashBlocks(RESOURCES, bytes, tailStart)

  // After the rest of the input, the standard wants the byte 0x80, zeros, and the length of the input in bits as a
  // number of 8 bytes. All of it fills one block or two
  tail.fill(0)
  for (let i = 0; i < tailLength; i++) {
    tail[i] = bytes[tailStart + i]
  }
  tail[tailLength] = 0x80
  const tailEnd = tailLength + 9 <= BLOCK_SIZE ? BLOCK_SIZE : BLOCK_SIZE * 2
  const bitsCount = bytesCount * 8
  writeUint32BigEndian(tail, tailEnd - 8, (bitsCount / 2 ** 32) | 0)
  writeUint32BigEndian(tail, tailEnd - 4, bitsCount | 0)
  hashBlocks(RESOURCES, tail, tailEnd)

  const result = new Uint8Array(32)
  for (let i = 0; i < 8; i++) {
    writeUint32BigEndian(result, i * 4, state[i])
  }
  return result
}

function toBytes(view: ArrayBufferView): Uint8Array {
  // With a new view also for a Uint8Array, sha256Buffer took 2 to 9% longer on 10 bytes in Node.js 22, and 12 to 19%
  // longer in Chromium 143, Firefox 144, and WebKit 26
  if (view instanceof Uint8Array) {
    return view
  }
  if (!ArrayBuffer.isView(view)) {
    throw new Error(`[sha256Buffer] Unsupported content type: ${typeof view}`)
  }
  return new Uint8Array(view.buffer, view.byteOffset, view.byteLength)
}

/** Updates the hash in `state` by each block of `data` before the position `end`, a multiple of BLOCK_SIZE */
// eslint-disable-next-line max-lines-per-function -- Its lines are the four steps of the standard for one block, with the formulas written in place. With functions for the formulas, sha256Buffer took 5 to 28% longer in WebKit 26 and Chromium 143
function hashBlocks(
  { k, w, state }: Resources,
  data: Uint8Array,
  end: number,
): void {
  // Every word stays a signed 32-bit integer: the arrays of words are signed, and every sum of words ends with | 0.
  // With unsigned arrays, sha256Buffer took 1.6 to 2.3 times as long in Firefox 144. Without | 0 at the sums of
  // `state`, it took 15 to 25 times as long in some runs of WebKit 26
  for (let offset = 0; offset < end; offset += BLOCK_SIZE) {
    for (let i = 0; i < 16; i++) {
      const pos = offset + i * 4
      w[i] =
        (data[pos] << 24) |
        (data[pos + 1] << 16) |
        (data[pos + 2] << 8) |
        data[pos + 3]
    }
    for (let i = 16; i < 64; i++) {
      const w2 = w[i - 2]
      const w15 = w[i - 15]
      const sigma2 =
        ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10)
      const sigma15 =
        ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3)
      w[i] = (sigma2 + w[i - 7] + sigma15 + w[i - 16]) | 0
    }

    // eslint-disable-next-line sonarjs/destructuring-assignment-syntax -- The destructuring would read the array through its iterator, with which sha256Buffer took 2 to 3 times as long in Node.js 22
    let a = state[0]
    let b = state[1]
    let c = state[2]
    let d = state[3]
    let e = state[4]
    let f = state[5]
    let g = state[6]
    let h = state[7]

    // Every iteration makes two rounds of the standard. A round computes a new `a` and a new `e`. The other variables
    // only keep earlier values: b, c, and d the three values of `a` before its present one, and f, g, and h those of
    // `e`. So the first round leaves its results in a1 and e1, the second one in a2 and e2, and then the variables move
    // once. With one round per iteration, sha256Buffer took 5 to 14% longer in Node.js 22 and 7 to 9% longer in
    // Chromium 143
    for (let i = 0; i < 64; i += 2) {
      const sigmaE =
        ((e >>> 6) | (e << 26)) ^
        ((e >>> 11) | (e << 21)) ^
        ((e >>> 25) | (e << 7))
      const chooseE = g ^ (e & (f ^ g))
      const sum = (h + sigmaE + chooseE + k[i] + w[i]) | 0
      const sigmaA =
        ((a >>> 2) | (a << 30)) ^
        ((a >>> 13) | (a << 19)) ^
        ((a >>> 22) | (a << 10))
      const majorityA = (a & b) ^ (c & (a ^ b))
      const e1 = (d + sum) | 0
      const a1 = (sum + sigmaA + majorityA) | 0

      const sigmaE1 =
        ((e1 >>> 6) | (e1 << 26)) ^
        ((e1 >>> 11) | (e1 << 21)) ^
        ((e1 >>> 25) | (e1 << 7))
      const chooseE1 = f ^ (e1 & (e ^ f))
      const sum1 = (g + sigmaE1 + chooseE1 + k[i + 1] + w[i + 1]) | 0
      const sigmaA1 =
        ((a1 >>> 2) | (a1 << 30)) ^
        ((a1 >>> 13) | (a1 << 19)) ^
        ((a1 >>> 22) | (a1 << 10))
      const majorityA1 = (a1 & a) ^ (b & (a1 ^ a))
      const e2 = (c + sum1) | 0
      const a2 = (sum1 + sigmaA1 + majorityA1) | 0

      h = f
      g = e
      f = e1
      e = e2
      d = b
      c = a
      b = a1
      a = a2
    }

    state[0] = (state[0] + a) | 0
    state[1] = (state[1] + b) | 0
    state[2] = (state[2] + c) | 0
    state[3] = (state[3] + d) | 0
    state[4] = (state[4] + e) | 0
    state[5] = (state[5] + f) | 0
    state[6] = (state[6] + g) | 0
    state[7] = (state[7] + h) | 0
  }
}

/** Writes the 32 bits of `word` as 4 bytes, the highest byte first */
function writeUint32BigEndian(
  bytes: Uint8Array,
  offset: number,
  word: number,
): void {
  bytes[offset] = word >>> 24
  bytes[offset + 1] = word >>> 16
  bytes[offset + 2] = word >>> 8
  bytes[offset + 3] = word
}

/**
 * The SHA-256 hash as 64 lowercase hex digits, like createHash('sha256').update(content).digest('hex') of Node.js, but
 * in browsers too. A text is hashed as its bytes in UTF-8. Returns null for null and undefined
 */
export function sha256(content: string | ArrayBufferView): string
export function sha256(content: Sha256Content): string | null
export function sha256(content: Sha256Content): string | null {
  const hash = sha256Buffer(content)
  return hash == null ? null : toHex(hash)
}

function createResources(): Resources {
  return {
    k: new Int32Array([
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
      0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
      0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
      0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
      0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
      0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
      0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
      0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
      0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ]),
    w: new Int32Array(64),
    stateInitial: new Int32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
      0x1f83d9ab, 0x5be0cd19,
    ]),
    state: new Int32Array(8),
    tail: new Uint8Array(BLOCK_SIZE * 2),
    textBytes: new Uint8Array(TEXT_BYTES_SIZE),
    encoder: new TextEncoder(),
  }
}
