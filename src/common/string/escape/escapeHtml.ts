// from: https://stackoverflow.com/a/28458409/5221762
/**
 * Escapes the characters that have a meaning in HTML, so that the text shows as itself in the content of an element
 * and in an attribute value in double or single quotes. Gives null for null and undefined
 */
export function escapeHtml(text: string): string
export function escapeHtml(text: string | null | undefined): string | null
export function escapeHtml(text: string | null | undefined): string | null {
  if (text == null) {
    return null
  }
  return text.replace(SPECIAL_CHARACTERS, escapeHtmlChar)
}

const SPECIAL_CHARACTERS = /[&<>"']/gu

function escapeHtmlChar(char: string): string {
  switch (char) {
    case '&':
      return '&amp;'
    case '<':
      return '&lt;'
    case '>':
      return '&gt;'
    case '"':
      return '&quot;'
    case "'":
      return '&#039;'
    default:
      throw new Error(
        `[escapeHtml][escapeHtmlChar] char (${char}) has no replacement`,
      )
  }
}
