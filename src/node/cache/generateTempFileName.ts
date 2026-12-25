import { randomUUID } from 'crypto'

/**
 * Gives the name of a new temporary file. Every call gives another name, also in other processes, so several processes
 * can write their temporary files into one folder
 */
export function generateTempFileName(): string {
  return `${randomUUID()}.tmp`
}
