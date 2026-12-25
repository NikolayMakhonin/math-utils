import { describe, it, expect } from 'vitest'
import { globGitIgnoreToPicomatch } from './globGitIgnoreToPicomatch'

describe('globGitIgnoreToPicomatch', () => {
  function test(glob: string, expected: string) {
    expect(globGitIgnoreToPicomatch(glob)).toBe(expected)
  }

  it('anchors a pattern with a slash at the start or in the middle to the folder of its file', () => {
    test('doc/frotz', 'doc/frotz')
    test('/doc/frotz', 'doc/frotz')
    test('doc/frotz/', 'doc/frotz/')
    test('abc/**', 'abc/**')
    test('!doc/frotz', '!doc/frotz')
  })

  it('lets a pattern without a slash, or with one only at its end, match at any level', () => {
    test('frotz', '**/frotz')
    test('frotz/', '**/frotz/')
    test('*.log', '**/*.log')
    test('!*.log', '!**/*.log')
    test('**/foo', '**/foo')
    // The prefix **/ looks superfluous here, because picomatch matches **.log at any level. But a caller can put the
    // path of the folder of the .gitignore file in front of the glob. Then sub/**.log would match only directly in sub,
    // while sub/**/**.log matches at any level below sub, as git does
    test('**.log', '**/**.log')
  })

  it('reads ( ) { } and | literally, as git does, and keeps an escape as it is', () => {
    test('a(b)', '**/a[(]b[)]')
    test('*.{js,ts}', '**/*.[{]js,ts[}]')
    test('a|b', '**/a[|]b')
    test('a\\(b', '**/a\\(b')
    test('a\\\\(b', '**/a\\\\[(]b')
  })

  it('escapes a ! that belongs to the name of a file, because picomatch would read it as a negation', () => {
    test('/!foo', '\\!foo')
    test('!/!foo', '!\\!foo')
    test('!!foo/bar', '!\\!foo/bar')
  })
})
