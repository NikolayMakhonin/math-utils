import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'
import type * as Vite from 'vite'
import type { PromiseLikeOrValue } from 'src/common/types/common'

// The module name is in a variable, so that bundlers cannot follow the import. A bundler that follows the import would
// put Vite into the build of this library, while Vite must be loaded from the node_modules of the project that calls
// calcMinifiedSize
const VITE_MODULE_NAME = 'vite'

// The code files of a folder, and the files among them that never get into the bundle: type declarations, tests, and
// the files of test, development and temporary folders
const CODE_FILE = /\.(?:ts|js|svelte)$/u
const NOT_BUNDLED_FILE =
  /\.d\.ts$|\.(?:test|node|browser|chrome)\.[jt]s$|\.e2e\.(?:slow|long|manual)\.[jt]s$|(?:^|[\\/])-(?:test|dev|tmp)[\\/]/u

// Leaves the code of every import out of the size. The option external of Rollup cannot do this alone: it never
// excludes virtual modules of Vite and of plugins, such as the helper that Vite adds for dynamic imports.
// Only the parts of a file itself stay in the size. A plugin can compile one file into several modules, as the Svelte
// plugin makes a separate module of the <style> of a component. The file then imports each such module by the path of
// the file with a query after it
const EXTERNAL_IMPORTS_PLUGIN: Vite.Plugin = {
  name: 'external-imports',
  enforce: 'pre',
  resolveId: {
    // The hook runs before the resolveId hooks of the plugins of the project, because a plugin that resolved an import
    // first would put the code of that import into the size
    order: 'pre',
    handler(id, importer) {
      if (importer != null && !id.startsWith(`${importer}?`)) {
        return { id, external: true }
      }
      return null
    },
  },
}

/**
 * Calculates how many bytes the JS and the CSS of the files take in a production bundle. It builds and minifies them
 * with the Vite that is installed in the calling project. The size leaves out everything that the files import, both
 * code and stylesheets. It includes all parts of the files themselves, such as the style of a Svelte component.
 * A folder stands for all its code files, `.ts`, `.js`, and `.svelte`, also in subfolders, but without type
 * declarations, tests, and the files of `-test`, `-dev`, and `-tmp` folders. Works only in Node.js
 * @param urls files and folders as file URLs, such as `new URL('./file.ts', import.meta.url)` in the calling test
 */
export async function calcMinifiedSize(
  urls: URL[],
  options?: null | CalcMinifiedSizeOptions,
): Promise<number> {
  const files = (await Promise.all(urls.map(getFiles))).flat()
  const viteConfig =
    typeof options?.viteConfig === 'function'
      ? await options.viteConfig(files)
      : options?.viteConfig

  const vite = (await import(
    /* @vite-ignore */ VITE_MODULE_NAME
  )) as typeof Vite

  // The settings of the measurement override those of the project, so that the project cannot change which code the
  // size counts
  const config = vite.mergeConfig<Vite.InlineConfig, Vite.InlineConfig>(
    viteConfig ?? {},
    {
      configFile: false,
      logLevel: 'silent',
      plugins: [EXTERNAL_IMPORTS_PLUGIN],
      build: {
        write: false,
        rollupOptions: {
          input: files,
          preserveEntrySignatures: 'strict',
          // Every import gets the same one-character path, because the bundle has no import paths, and the real paths,
          // absolute ones among them, would make the size depend on the location of the project
          output: { paths: () => '_' },
        },
      },
    },
  )
  const output = await runInProduction(() => vite.build(config))
  if (!('output' in output)) {
    throw new Error(
      '[test][calcMinifiedSize] the build should give one output. Check build.rollupOptions.output and build.watch of viteConfig',
    )
  }
  return calcOutputSize(output)
}

export type CalcMinifiedSizeOptions = {
  /**
   * Settings of Vite for the build. The config file of the project is not read, so give here the settings of its
   * production build that change the code, such as plugins, aliases, and the browser target.
   * A function can give settings that depend on the files, such as a plugin that only some of them need.
   * Default: the default settings of Vite
   */
  viteConfig?: null | Vite.InlineConfig | CalcMinifiedSizeCreateViteConfig
}

/** Gives the settings for a build of the files. It gets their absolute paths, for a folder those of its code files */
export type CalcMinifiedSizeCreateViteConfig = (
  files: readonly string[],
) => PromiseLikeOrValue<Vite.InlineConfig>

/** The path of a file, or the paths of the code files of a folder */
async function getFiles(url: URL): Promise<string[]> {
  const inputPath = fileURLToPath(url)
  const stat = await fs.promises.stat(inputPath)
  if (!stat.isDirectory()) {
    return [inputPath]
  }
  const folderFiles = await fs.promises.readdir(inputPath, { recursive: true })
  const codeFiles = folderFiles.filter(
    file => CODE_FILE.test(file) && !NOT_BUNDLED_FILE.test(file),
  )
  if (codeFiles.length === 0) {
    throw new Error(
      `[test][calcMinifiedSize] folder (${inputPath}) has no code files`,
    )
  }
  return codeFiles.map(file => path.join(inputPath, file))
}

// The builds that run at the same time share NODE_ENV of the process. The first of them saves it here, and the last one
// restores it
let buildsCount = 0
let nodeEnvBeforeBuilds: string | undefined

/**
 * Runs a build under NODE_ENV=production. Under another one, such as test, which vitest sets, Vite keeps the
 * development code: the branches of import.meta.env.DEV, the development mode of Svelte components, etc
 */
async function runInProduction<T>(build: () => Promise<T>): Promise<T> {
  if (buildsCount === 0) {
    nodeEnvBeforeBuilds = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
  }
  buildsCount++
  try {
    return await build()
  } finally {
    buildsCount--
    if (buildsCount === 0) {
      if (nodeEnvBeforeBuilds == null) {
        delete process.env.NODE_ENV
      } else {
        // eslint-disable-next-line require-atomic-updates -- The last build has ended. The first one saved this value
        process.env.NODE_ENV = nodeEnvBeforeBuilds
      }
    }
  }
}

function calcOutputSize(output: Vite.Rolldown.RolldownOutput): number {
  let size = 0
  const items = output.output
  for (let i = 0, len = items.length; i < len; i++) {
    const item = items[i]
    if (item.type === 'chunk') {
      size += Buffer.byteLength(item.code)
    } else if (item.fileName.endsWith('.css')) {
      size += Buffer.byteLength(item.source)
    }
  }
  return size
}
