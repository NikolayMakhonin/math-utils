let HEX_PAIRS: Uint16Array | null = null
let DECODER: TextDecoder | null = null

/**
 * Like buffer.toString('hex') of Node.js, but for every ArrayBufferView, and in browsers too. Gives two lowercase hex
 * digits per byte, in the order of the bytes in memory
 */
export function toHex(data: ArrayBufferView): string {
  // A Uint8Array is read as it is. Creating a view of it made a call on 32 bytes 9 to 18% slower
  const bytes =
    data instanceof Uint8Array
      ? data
      : new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  // On 16 to 1024 bytes, the code below took 1.2 to 5 times as long as the method of the platform
  // in Chromium 143, Firefox 144, and WebKit 26
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- The types give toHex to every Uint8Array, but browsers older than Chrome 140, Firefox 133, and Safari 18.2, and Node.js older than 25 lack it
  if (bytes.toHex != null) {
    return bytes.toHex()
  }
  // The table and the decoder are created at the first call. At module level, an import of the module would create
  // them, which is a side effect, while package.json promises that no module has one ("sideEffects": false)
  HEX_PAIRS ??= createHexPairs()
  DECODER ??= new TextDecoder()
  const hexPairs = HEX_PAIRS
  const len = bytes.length
  const pairs = new Uint16Array(len)
  // One copy moves the codes of both digits of a byte, as one 16-bit value of the table.
  // A copy keeps the bytes of a value in their order in memory, whatever the byte order of the platform.
  // Copying the two codes one by one took more time. With one copy for both, a call took 4 to 11% less time on 32 bytes
  // and 12 to 14% less on 1024 bytes
  for (let i = 0; i < len; i++) {
    pairs[i] = hexPairs[bytes[i]]
  }
  // TextDecoder makes the string of all the codes in one call.
  // Joining strings of two digits per byte took 2.45 to 2.55 times as long on 32 bytes, and 4.3 to 4.5 times as long
  // on 1024 bytes
  return DECODER.decode(pairs)
}

/**
 * Gives for each byte the codes of its two hex digits as one 16-bit value, whose bytes in memory hold the digits in
 * their order in the text
 */
function createHexPairs(): Uint16Array {
  let hex = ''
  /* eslint-disable @typescript-eslint/no-magic-numbers -- A byte has 256 values, which hex, radix 16, writes in two digits */
  for (let i = 0; i < 256; i++) {
    hex += i.toString(16).padStart(2, '0')
  }
  /* eslint-enable @typescript-eslint/no-magic-numbers */
  return new Uint16Array(new TextEncoder().encode(hex).buffer)
}
