import { describe, expect, it } from 'vitest'
import { clockDateReal } from '../clock-date'
import { clockTimeReal } from '../clock-time'
import { clockReal } from './clockReal'

describe('clockReal', () => {
  it('holds clockDateReal and clockTimeReal themselves, so a correction of clockDateReal changes its dates', () => {
    expect(clockReal.date).toBe(clockDateReal)
    expect(clockReal.time).toBe(clockTimeReal)
  })
})
