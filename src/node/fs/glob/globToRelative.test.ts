import { describe, it, expect } from 'vitest'
import { globToRelative } from './globToRelative'

describe('globToRelative', () => {
  describe('when relativePath is empty or current directory', () => {
    it('should convert the glob also for empty relativePath', () => {
      expect(globToRelative('*.js', '')).toBe('**/*.js')
      expect(globToRelative('/dist', '')).toBe('dist')
    })

    it('should convert the glob also for current directory', () => {
      expect(globToRelative('*.js', '.')).toBe('**/*.js')
      expect(globToRelative('/dist', '.')).toBe('dist')
    })
  })

  describe('when glob starts with /', () => {
    it('should prepend relativePath to absolute glob', () => {
      expect(globToRelative('/dist', 'src')).toBe('src/dist')
    })

    it('should handle relativePath with trailing slash', () => {
      expect(globToRelative('/dist', 'src/')).toBe('src/dist')
    })

    it('should handle multiple levels', () => {
      expect(globToRelative('/node_modules', 'app/src')).toBe(
        'app/src/node_modules',
      )
    })

    it('should keep the ! that starts the name, which git reads as a part of the name', () => {
      expect(globToRelative('/!foo', 'src')).toBe('src/!foo')
    })
  })

  describe('when glob starts with ./', () => {
    it('should replace ./ with relativePath', () => {
      expect(globToRelative('./build', 'src')).toBe('src/build')
    })

    it('should handle nested paths', () => {
      expect(globToRelative('./dist/bundle.js', 'app/src')).toBe(
        'app/src/dist/bundle.js',
      )
    })
  })

  describe('when glob starts with ../', () => {
    it('should resolve ../ against relativePath', () => {
      expect(globToRelative('../config', 'src/utils')).toBe('src/config')
    })

    it('should resolve several ../ against relativePath', () => {
      expect(globToRelative('../../global.css', 'src/components')).toBe(
        'global.css',
      )
    })
  })

  describe('when glob starts with **', () => {
    it('should prepend relativePath to recursive glob', () => {
      expect(globToRelative('**/*.js', 'src')).toBe('src/**/*.js')
    })

    it('should handle specific recursive patterns', () => {
      expect(globToRelative('**/node_modules', 'app')).toBe(
        'app/**/node_modules',
      )
    })

    it('should let a pattern without a slash match at any level below relativePath', () => {
      expect(globToRelative('**.log', 'src')).toBe('src/**/**.log')
    })
  })

  describe('when glob is a simple pattern', () => {
    it('should put /**/ between relativePath and glob', () => {
      expect(globToRelative('*.js', 'src')).toBe('src/**/*.js')
    })

    it('should handle file extensions', () => {
      expect(globToRelative('*.ts', 'lib/utils')).toBe('lib/utils/**/*.ts')
    })

    it('should handle directory names', () => {
      expect(globToRelative('node_modules', 'src')).toBe('src/**/node_modules')
    })
  })

  describe('when glob has a slash in the middle', () => {
    it('should anchor the glob to relativePath', () => {
      expect(globToRelative('doc/frotz', 'src')).toBe('src/doc/frotz')
      expect(globToRelative('doc/frotz/', 'src')).toBe('src/doc/frotz/')
    })
  })

  describe('when glob has negation prefix !', () => {
    it('should preserve negation for absolute paths', () => {
      expect(globToRelative('!/dist', 'src')).toBe('!src/dist')
    })

    it('should preserve negation for relative paths', () => {
      expect(globToRelative('!./build', 'src')).toBe('!src/build')
    })

    it('should preserve negation for simple patterns', () => {
      expect(globToRelative('!*.log', 'src')).toBe('!src/**/*.log')
    })

    it('should preserve negation for parent references', () => {
      expect(globToRelative('!../config', 'src')).toBe('!config')
    })

    it('should preserve negation for recursive patterns', () => {
      expect(globToRelative('!**/*.test.js', 'src')).toBe('!src/**/*.test.js')
    })
  })

  describe('when glob has the exclusion mark ^', () => {
    it('should keep the mark in front, also before a negation', () => {
      expect(globToRelative('^*.log', 'src')).toBe('^src/**/*.log')
      expect(globToRelative('^!/dist', 'src')).toBe('^!src/dist')
    })
  })

  describe('path normalization', () => {
    it('should normalize paths with multiple slashes', () => {
      expect(globToRelative('/dist', 'src//utils')).toBe('src/utils/dist')
    })

    it('should handle backslashes on Windows-style paths', () => {
      expect(globToRelative('/dist', 'src\\utils')).toBe('src/utils/dist')
    })

    it('should normalize complex relative paths', () => {
      expect(globToRelative('../config', 'src/./utils')).toBe('src/config')
    })
  })

  describe('when glob has a backslash escape', () => {
    it('should keep the escaped character literal, as git reads it', () => {
      // The Emacs line for autosave files such as #notes#
      expect(globToRelative('\\#*\\#', '')).toBe('**/#*#')
      expect(globToRelative('\\#*\\#', 'src')).toBe('src/**/#*#')
      expect(globToRelative('\\!important', 'src')).toBe('src/**/!important')
      // A character of glob syntax becomes a class of one character, which holds no backslash
      expect(globToRelative('a\\*b', 'src')).toBe('src/**/a[*]b')
      expect(globToRelative('\\|x', 'src')).toBe('src/**/[|]x')
    })
  })

  describe('when relativePath has characters of glob syntax', () => {
    it('should put each such character into a class, such as [(], so that it matches itself', () => {
      expect(globToRelative('*.log', 'app/[id]')).toBe('app/[[]id[]]/**/*.log')
      expect(globToRelative('*.log', 'app/(group)')).toBe(
        'app/[(]group[)]/**/*.log',
      )
      expect(globToRelative('/dist', 'app/{a,b}*?')).toBe(
        'app/[{]a,b[}][*][?]/dist',
      )
      expect(globToRelative('*.log', 'a|b')).toBe('a[|]b/**/*.log')
    })
  })

  describe('edge cases', () => {
    it('should handle empty glob', () => {
      expect(globToRelative('', 'src')).toBe('src/**/')
    })

    it('should handle glob with only negation', () => {
      expect(globToRelative('!', 'src')).toBe('!src/**/')
    })

    it('should handle relativePath with complex nesting', () => {
      expect(globToRelative('*.js', 'a/b/c/d')).toBe('a/b/c/d/**/*.js')
    })
  })
})
