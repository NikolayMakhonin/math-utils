import { clockDateReal } from '../clock-date'
import { clockTimeReal } from '../clock-time'
import type { IClock } from './contracts'

/**
 * The clocks of the device. Its `date` is clockDateReal, so a correction of clockDateReal changes the dates here too
 */
export const clockReal: IClock = { date: clockDateReal, time: clockTimeReal }
