import { describe, expect, it } from 'vitest'
import { nodeBeep } from './nodeBeep'

// A run plays the beep of the system aloud. On Linux it needs the program beep

describe('nodeBeep', () => {
  it('plays the beep of the system', async () => {
    await expect(nodeBeep()).resolves.toBeUndefined()
  })
})
