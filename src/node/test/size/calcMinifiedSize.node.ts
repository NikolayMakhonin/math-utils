import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import type { Plugin } from 'vite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  calcMinifiedSize,
  type CalcMinifiedSizeCreateViteConfig,
} from './calcMinifiedSize'

describe('calcMinifiedSize', () => {
  afterEach(async () => {
    vi.unstubAllEnvs()
    await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
  })

  it('counts the minified code of a file', async () => {
    const size = await calcMinifiedSize([IMPORTED_URL])
    const { size: sourceSize } = await fs.promises.stat(IMPORTED_URL)
    expect(size).toBeGreaterThan('text of the imported module'.length)
    expect(size).toBeLessThan(sourceSize)
  })

  it('counts a folder as the sum of its code files, each without what it imports', async () => {
    // The folder also has a stylesheet and a -dev folder, which do not count. Its file styled.js imports importer.ts,
    // and importer.ts imports imported.ts. Vite adds one helper to both of them for their dynamic imports. If a size
    // included what the file imports, the sum of the sizes would count this code several times, and the build of the
    // folder only once
    const files = [IMPORTER_URL, IMPORTED_URL, STYLED_URL]
    let sum = 0
    for (const file of files) {
      sum += await calcMinifiedSize([file])
    }
    expect(await calcMinifiedSize(files)).toBe(sum)
    expect(await calcMinifiedSize([FOLDER_URL])).toBe(sum)
  })

  it('takes the code files of a folder without declarations, tests, and folders of tests', async () => {
    const bundledFiles = [
      'a.ts',
      'b.js',
      'c.svelte',
      'sub/latest.ts',
      'test/a.ts',
      'a-dev/a.ts',
    ]
    const otherFiles = [
      'data.json',
      'a.css',
      'a.d.ts',
      'a.test.ts',
      'a.perf.node.ts',
      'a.browser.js',
      'a.chrome.ts',
      'a.e2e.slow.ts',
      'a.e2e.long.js',
      'a.e2e.manual.ts',
      '-test/a.ts',
      '-dev/a.ts',
      'sub/-tmp/a.ts',
    ]
    for (const file of [...bundledFiles, ...otherFiles]) {
      await writeTmpFile(file, '')
    }

    // The test needs only the list of the files, which viteConfig gets before the build. The build itself would need a
    // compiler for the .svelte file, so this error ends calcMinifiedSize before it
    const error = new Error('test')
    const createViteConfig = vi.fn<CalcMinifiedSizeCreateViteConfig>(() =>
      Promise.reject(error),
    )
    await expect(
      calcMinifiedSize([pathToFileURL(DIR_TMP)], {
        viteConfig: createViteConfig,
      }),
    ).rejects.toBe(error)
    const [files] = createViteConfig.mock.calls[0]
    expect(new Set(files)).toEqual(
      new Set(bundledFiles.map(o => path.resolve(DIR_TMP, o))),
    )
  })

  it('counts a stylesheet, and the style that a plugin compiles from a file', async () => {
    const stylesheetSize = await calcMinifiedSize([STYLESHEET_URL])
    // Minified output ends with a line break
    expect(stylesheetSize).toBe('.calc-minified-size{color:red}\n'.length)
    // The plugin gives styled.js a style with the rule of the stylesheet
    expect(
      await calcMinifiedSize([STYLED_URL], {
        viteConfig: { plugins: [STYLE_PART_PLUGIN] },
      }),
    ).toBe((await calcMinifiedSize([STYLED_URL])) + stylesheetSize)
  })

  it('leaves out imports also when a plugin of the project resolves them', async () => {
    const size = await calcMinifiedSize([IMPORTER_URL])
    for (const plugin of RESOLVING_PLUGINS) {
      expect(
        await calcMinifiedSize([IMPORTER_URL], {
          viteConfig: { plugins: [plugin] },
        }),
      ).toBe(size)
    }
  })

  it('a function as viteConfig gets the files of the build and gives its settings', async () => {
    const viteConfig = { plugins: [STYLE_PART_PLUGIN] }
    const createViteConfig = vi.fn<CalcMinifiedSizeCreateViteConfig>(() =>
      Promise.resolve(viteConfig),
    )
    expect(
      await calcMinifiedSize([FOLDER_URL], { viteConfig: createViteConfig }),
    ).toBe(await calcMinifiedSize([FOLDER_URL], { viteConfig }))

    expect(createViteConfig).toHaveBeenCalledOnce()
    const [files] = createViteConfig.mock.calls[0]
    expect(files).toHaveLength(3)
    // The file system sets their order
    expect(files).toEqual(
      expect.arrayContaining(
        [IMPORTER_URL, IMPORTED_URL, STYLED_URL].map(o => fileURLToPath(o)),
      ),
    )
  })

  it('writes no files, whatever viteConfig says', async () => {
    const outDir = path.resolve(DIR_TMP, 'dist')
    await calcMinifiedSize([IMPORTED_URL], {
      viteConfig: { build: { outDir, write: true } },
    })
    await expect(fs.promises.stat(outDir)).rejects.toThrow('ENOENT')
  })

  it('counts no other files of the output than JS and CSS', async () => {
    const plugin: Plugin = {
      name: 'other-file',
      buildStart() {
        this.emitFile({ type: 'asset', fileName: 'other.txt', source: 'text' })
      },
    }
    expect(
      await calcMinifiedSize([IMPORTED_URL], {
        viteConfig: { plugins: [plugin] },
      }),
    ).toBe(await calcMinifiedSize([IMPORTED_URL]))
  })

  it('builds production code also under another NODE_ENV', async () => {
    const text =
      'a text of the development code, which the production bundle leaves out'
    const file = await writeTmpFile(
      'env.ts',
      `export const TEXT = import.meta.env.DEV ? '${text}' : ''`,
    )
    vi.stubEnv('NODE_ENV', 'development')
    expect(await calcMinifiedSize([file])).toBeLessThan(text.length)
  })

  it('restores NODE_ENV when the last of several simultaneous builds ends, also with an error', async () => {
    for (const nodeEnv of ['test', undefined]) {
      vi.stubEnv('NODE_ENV', nodeEnv)
      const first = calcMinifiedSize([IMPORTED_URL])
      const nodeEnvsAfterFirst: unknown[] = []
      await calcMinifiedSize([STYLED_URL], {
        viteConfig: {
          plugins: [
            {
              name: 'wait-first',
              async buildStart() {
                await first
                nodeEnvsAfterFirst.push(process.env.NODE_ENV)
              },
            },
          ],
        },
      })
      expect(nodeEnvsAfterFirst).toEqual(['production'])
      expect(process.env.NODE_ENV).toBe(nodeEnv)

      await expect(
        calcMinifiedSize([IMPORTED_URL], {
          viteConfig: {
            plugins: [
              {
                name: 'error',
                buildStart() {
                  throw new Error('test')
                },
              },
            ],
          },
        }),
      ).rejects.toThrow('test')
      expect(process.env.NODE_ENV).toBe(nodeEnv)
    }
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./calcMinifiedSize.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(1613)
  })

  it('errors', async () => {
    await expect(
      calcMinifiedSize([
        // fallow-ignore-next-line unresolved-import -- missing on purpose: the test checks the error of a missing file
        new URL('./-test/calc-minified-size/missing.ts', import.meta.url),
      ]),
    ).rejects.toThrow('ENOENT')
    const folderUrl = new URL(
      './-test/calc-minified-size/dev-only',
      import.meta.url,
    )
    await expect(calcMinifiedSize([folderUrl])).rejects.toThrow(
      new Error(
        `[test][calcMinifiedSize] folder (${fileURLToPath(folderUrl)}) has no code files`,
      ),
    )
    await expect(
      calcMinifiedSize([IMPORTED_URL], {
        viteConfig: { build: { rollupOptions: { output: [{}, {}] } } },
      }),
    ).rejects.toThrow(
      new Error(
        '[test][calcMinifiedSize] the build should give one output. Check build.rollupOptions.output and build.watch of viteConfig',
      ),
    )
  })
})

const DIR_TMP = `-tmp/-test/calcMinifiedSize/${process.pid}`

/** Writes a file into DIR_TMP and gives its URL */
async function writeTmpFile(file: string, text: string): Promise<URL> {
  const filePath = path.join(DIR_TMP, file)
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true })
  await fs.promises.writeFile(filePath, text)
  return pathToFileURL(filePath)
}

const FOLDER_URL = new URL('./-test/calc-minified-size', import.meta.url)
const IMPORTER_URL = new URL(
  './-test/calc-minified-size/importer.ts',
  import.meta.url,
)
const IMPORTED_URL = new URL(
  './-test/calc-minified-size/imported.ts',
  import.meta.url,
)
const STYLED_URL = new URL(
  './-test/calc-minified-size/styled.js',
  import.meta.url,
)
const STYLESHEET_URL = new URL(
  './-test/calc-minified-size/style.css',
  import.meta.url,
)
const STYLE_PART_QUERY = '?style&lang.css'

// Imitates a plugin that compiles one file into several modules, as the Svelte plugin makes a separate module of the
// <style> of a component. It adds to styled.js an import of a style, by the path of styled.js with a query after it.
// The code of the style is that of style.css.
// The file is not a .ts file, because its style would then have a path that ends with .ts before the query. Vite
// compiles every such module as TypeScript, which fails for CSS
const STYLE_PART_PLUGIN: Plugin = {
  name: 'style-part',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/styled.js')) {
      return null
    }
    return `${code}\nimport ${JSON.stringify(id + STYLE_PART_QUERY)}`
  },
  load(id) {
    if (!id.endsWith(STYLE_PART_QUERY)) {
      return null
    }
    return fs.promises.readFile(STYLESHEET_URL, 'utf8')
  },
}

// Each of these plugins imitates a plugin of a project that resolves imports itself, as one for the aliases of
// tsconfig.json does. Vite has two options that run a plugin before the others, enforce and order, and each of these
// plugins uses one of them
const RESOLVING_PLUGINS: Plugin[] = [
  { name: 'resolving', enforce: 'pre', resolveId: resolveImport },
  { name: 'resolving', resolveId: { order: 'pre', handler: resolveImport } },
]

/** Resolves a relative import to a .ts file beside the importer */
function resolveImport(id: string, importer: string | undefined) {
  if (importer == null || !id.startsWith('./')) {
    return null
  }
  return path.join(path.dirname(importer), `${id}.ts`)
}
