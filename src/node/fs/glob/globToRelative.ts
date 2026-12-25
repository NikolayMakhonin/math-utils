import * as path from 'path'
import { pathNormalize } from 'src/node/fs/pathNormalize'
import { globGitIgnoreToPicomatch } from './globGitIgnoreToPicomatch'

/**
 * Converts a line of a file like .gitignore into a glob for createMatchPath, where relativePath is the path of the
 * folder of that file from the root folder of the globs. The glob starts with this path. It matches the same files and
 * folders as git does by the line, but not what lies inside a folder that it matches.
 * A character that a backslash escapes in the line matches literally, and so does a character of glob syntax in
 * relativePath, such as the parentheses of (group).
 * A ^ at the start of the line, by which createMatchPath excludes paths, stays at the start of the glob.
 * Some lines give a wrong glob, because createMatchPath takes a ! or ^ at the start for its own marks, and every
 * backslash for a slash:
 * - every line, if relativePath starts with ! or ^
 * - a line such as /!name or /^name, if relativePath is empty
 * - a line with an escaped backslash, with a backslash at its end, or with a backslash inside a class, such as [\]]
 */
export function globToRelative(glob: string, relativePath: string): string {
  const exclude = glob.startsWith('^')
  let pattern = globGitIgnoreToPicomatch(exclude ? glob.substring(1) : glob)
  const negative = pattern.startsWith('!')
  if (negative) {
    pattern = pattern.substring(1)
  }
  // A backslash of a .gitignore line escapes the next character
  pattern = pattern.replace(ESCAPED_CHARACTER, (_match, character: string) =>
    character.replace(GLOB_SYNTAX, '[$&]'),
  )

  // The function globGitIgnoreToPicomatch gives a glob relative to the folder
  // of the .gitignore file, so the path of that folder goes in front of it
  if (relativePath) {
    pattern = `${pathNormalize(relativePath).replace(GLOB_SYNTAX, '[$&]')}/${pattern}`
  }
  pattern = pathNormalize(path.normalize(pattern))

  if (negative) {
    pattern = `!${pattern}`
  }
  if (exclude) {
    pattern = `^${pattern}`
  }
  return pattern
}

// The characters that have a meaning in a glob of picomatch, without !, +, and @. Inside a glob, these three have a
// meaning only before a (, and the function above turns every ( into a class.
// A class of one character, such as [(], matches the character itself. A backslash would do this too, but
// createMatchPath would turn it into a slash
const GLOB_SYNTAX = /[*?[\](){}|]/gu
// A backslash and the character after it, which the backslash escapes
const ESCAPED_CHARACTER = /\\(?<character>.)/gu
