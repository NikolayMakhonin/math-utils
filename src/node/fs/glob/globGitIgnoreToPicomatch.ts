/**
 * Converts a pattern of a .gitignore file into a glob of picomatch, which matches the same files and folders as git
 * does by the pattern. But the glob does not match what lies inside a folder that it matches, while git ignores that
 * too. The paths have to be relative to the folder of the .gitignore file. Call picomatch with its option dot, because
 * git also matches names that start with a dot.
 * A ! at the start, which negates the pattern, stays at the start of the glob. A / at the end, by which git matches
 * folders alone, stays at the end of the glob. Picomatch then matches a path only if the path ends with a / too.
 * A class of the pattern that holds one of the characters ( ) { } or |, such as [(|)], gives a wrong glob
 */
export function globGitIgnoreToPicomatch(glob: string): string {
  const negative = glob.startsWith('!')
  let pattern = negative ? glob.substring(1) : glob
  // The library works with globs of picomatch, because AI agents understand them better than the patterns of
  // .gitignore. In a .gitignore file, a pattern with a slash at the start or in the middle matches only a path that
  // begins in the folder of the file. A pattern without such a slash matches at any level below that folder
  const slashIndex = pattern.indexOf('/')
  if (slashIndex === 0) {
    pattern = pattern.substring(1)
  } else if (slashIndex < 0 || slashIndex === pattern.length - 1) {
    pattern = `**/${pattern}`
  }
  // After the removal of a leading ! or slash, the rest of the pattern can start with another !. Git reads it as a part
  // of the name, while picomatch would read it as a negation
  if (pattern.startsWith('!')) {
    pattern = `\\${pattern}`
  }
  // Git reads ( ) { } and | literally, while picomatch reads them as groups, extglobs such as +(a), lists of variants,
  // and alternatives. A class of one such character, such as [(], matches the character itself
  pattern = pattern.replace(PICOMATCH_ONLY_SYNTAX, match =>
    match.startsWith('\\') ? match : `[${match}]`,
  )
  return negative ? `!${pattern}` : pattern
}

// A backslash escape, which picomatch reads as git does, so the conversion keeps it,
// or one of the characters that git reads literally and picomatch as syntax
const PICOMATCH_ONLY_SYNTAX = /\\.|[(){}|]/gu
