/**
 * Escapes the characters that have a meaning in a pattern of a regular expression, so that the result in a pattern
 * matches exactly this text, with the flag u and without it. The result must not stand in a character class, such as
 * [abc], because a hyphen has a meaning there and is not escaped. Gives null for null and undefined
 */
export function escapeRegExp(text: string): string
export function escapeRegExp(text: string | null | undefined): string | null
export function escapeRegExp(text: string | null | undefined): string | null {
  if (text == null) {
    return null
  }
  return text.replace(SPECIAL_CHARACTERS, '\\$&')
}

const SPECIAL_CHARACTERS = /[/\\^$*+?.()|[\]{}]/gu
