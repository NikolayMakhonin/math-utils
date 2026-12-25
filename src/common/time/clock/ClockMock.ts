import { ClockDateMock } from '../clock-date'
import { ClockTimeMock } from '../clock-time'
import type { IClock } from './contracts'

/**
 * The clocks for tests. Both stand still until a test moves `time`, which moves `date` forward by the same amount.
 * date.setValue() sets the date alone
 */
export class ClockMock implements IClock {
  readonly time = new ClockTimeMock()
  readonly date = new ClockDateMock({ clockTime: this.time })
}
