import js from '@eslint/js'
import prettierRecommended from 'eslint-plugin-prettier/recommended'
import sonarjs from 'eslint-plugin-sonarjs'
import ts from 'typescript-eslint'

// The rules that the whole project moves to: they apply to the polished modules listed in FILES,
// while old code keeps the rules of eslint.config.mjs.
// When no old code remains, these rules move to eslint.config.mjs and this file goes away

// Must match include of tsconfig.new.json: the rules that need type information get it from that config
const FILES = [
  'src/common/constants.*',
  'src/common/object/isNullish.*',
  'src/common/object/weak-or/**',
  'src/common/async/promise/isPromiseLike.*',
  'src/common/async/abort/constants.*',
  'src/common/object/isPlainObject.*',
  'src/node/fs/pathNormalize.*',
  'src/common/object/equalArray.*',
  'src/common/object/setOwnProperty.*',
  'src/common/debug/console/alertReplace.*',
  'src/common/string/escape/escapeRegExp.*',
  'src/common/string/format/getObjectId.*',
  'src/node/test/helpers/clickAll.*',
  'src/common/number/numberMod.*',
  'src/common/async/promise/ManualPromise.*',
  'src/common/async/abort/promiseToAbortSignal.*',
  'src/common/debug/stack-trace/getStackTrace.*',
  'src/common/async/promise/promiseAllWait.*',
  'src/common/test/AbortSignalMock.*',
  'src/common/object/arrayFilterFast.*',
  'src/common/string/escape/escapeHtml.*',
  'src/common/debug/stack-trace/fixStackTrace.*',
  'src/common/async/abort/abortSignalToPromise.*',
  'src/node/fs/glob/globGitIgnoreToPicomatch.*',
  'src/common/crypto/**',
  'src/common/async/promise/rejectAsResolve.*',
  'src/common/types/common.*',
  'src/common/random/createUniquePseudoRandom.*',
  'src/common/debug/LogLevel.*',
  'src/common/object/setFuncName.*',
  'src/common/async/promise/promiseLikeToPromise.*',
  'src/common/async/promise/toPromise.*',
  'src/common/async/promise/promiseFinally.*',
  'src/common/object/getEnumValues.*',
  'src/common/async/abort/promiseToAbortable.*',
  'src/common/gzip/**',
  'src/common/object/checkJsonLike.*',
  'src/node/fs/glob/globToRelative.*',
  'src/common/async/runWithFinally.*',
  'src/common/async/abort/useAbortController.*',
  'src/common/async/abort/withAbortSignal.*',
  'src/common/object/getNormalizedObject.*',
  'src/common/object/deepCloneJsonLike.*',
  'src/node/process/exec.*',
  'src/node/process/nodeBeep.*',
  'src/common/async/wait/waitMicrotasks.*',
  'src/node/test/e2e/setPlaywrightPriorityLow.*',
  'src/common/number/prime.*',
  'src/common/random/Random.*',
  'src/common/async/priority/Priority.*',
  'src/common/object/deepEqualJsonLike.*',
  'src/common/object/deepEqualJsonLikeMap.*',
  'src/common/number/minMax.*',
  'src/common/string/format/truncateString.*',
  'src/common/object/compareJsonLike.*',
  'src/common/debug/console/methodsReplace.*',
  'src/common/debug/console/consoleReplace.*',
  'src/common/time/timeZone.*',
  'src/common/string/format/formatDate.*',
  'src/common/string/format/formatDateFileName.*',
  'src/common/async/Locker.*',
  'src/node/fs/fsStats.*',
  'src/common/async/abort/combineAbortSignals.*',
  'src/common/time/clock-time/**',
  'src/common/async/wait/waitClockTimeMock.*',
  'src/common/random/helpers.*',
  'src/node/test/helpers/waitPageStable.*',
  'src/common/async/value-state/**',
  'src/common/async/lazy.*',
  'src/common/url/urlGet.*',
  'src/common/number/floatAsInt.*',
  'src/common/string/color/**',
  'src/common/async/priority-queue/**',
  'src/common/time/clock-date/**',
  'src/node/test/size/**/*.ts',
  'src/common/time/clock/**',
  'src/common/cache/getJsonKey.*',
  'src/common/cache/getHashKey.*',
  'src/node/cache/generateTempFileName.*',
  'src/common/async/wait/delay.*',
  'src/common/async/pool/checkPoolCount.*',
  'src/common/async/pool/PoolHoldError.*',
  'src/common/async/pool/Pool.*',
  'src/common/async/pool/PoolWrapper.*',
  'src/common/async/pool/poolRun*.*',
  'src/common/async/object-pool/checkRange.*',
  'src/common/test/match/matchers/constants.*',
  'src/common/async/timeout/**',
  'src/common/time/getDateInet.*',
  'src/common/time/getDateInetRange.*',
  'src/common/async/object-pool/StackPool.*',
  'src/node/test/refactor/loadJson.*',
  'src/node/test/refactor/saveJson.*',
  'src/node/test/e2e/test/delayOnError.*',
  'src/node/test/refactor/forcePseudoClasses.*',
  'src/common/cache/types.*',
  'src/common/converter/**',
  'src/node/test/refactor/getObjectsDiff.*',
  'src/common/cache/MemoryStorage.*',
  'src/common/cache/CacheStats.*',
  'src/node/test/e2e/test/useBrowser.*',
  'src/node/test/e2e/test/useBrowserContext.*',
  'src/node/test/e2e/test/context.*',
]
// The tests, and the data and helpers of tests in -test folders
const TEST_FILES = [
  '**/*.{test,node,browser,chrome}.ts',
  '**/*.e2e.{slow,long,manual}.ts',
  '**/-test/**/*.ts',
]

// ESLint refuses a block with an empty list of files, so the config holds no block while FILES is empty
export default FILES.length === 0
  ? []
  : ts.config(
      {
        files: FILES,
        extends: [
          js.configs.all,
          ...ts.configs.strictTypeChecked,
          ...ts.configs.stylisticTypeChecked,
          prettierRecommended,
        ].map(toWarnLevel),
        plugins: { sonarjs },
        languageOptions: {
          parserOptions: {
            project: './tsconfig.new.json',
            tsconfigRootDir: import.meta.dirname,
          },
        },
        rules: {
          ...allSonarRules(),

          // Set to enforce the rules of the project: id-length those of names in
          // ai/project/base/docs/rules/common/naming.md, the others those of code in
          // ai/project/base/docs/rules/code/TypeScript/rules/lib.md
          'func-style': ['warn', 'declaration'],
          'id-length': [
            'warn',
            {
              exceptions: ['i', 'j', 'k', 'o', 'a', 'b', 'x', 'y', '_'],
              properties: 'never',
            },
          ],
          eqeqeq: ['warn', 'always', { null: 'ignore' }],
          'no-restricted-properties': [
            'warn',
            {
              object: 'Object',
              property: 'assign',
              message:
                'Use the spread or assignments. TypeScript does not check the properties that Object.assign writes',
            },
          ],

          // Configured so that they allow what the code rules of the project allow
          camelcase: ['warn', { properties: 'never' }],
          'capitalized-comments': [
            'warn',
            'always',
            {
              ignoreConsecutiveComments: true,
              ignorePattern:
                'fallow-ignore|noinspection|docs:|from:|see:|benchmark:|console\\.',
            },
          ],
          'max-lines-per-function': [
            'warn',
            { skipBlankLines: true, skipComments: true },
          ],
          // Hot code passes its values as separate parameters instead of an options object, by the lib rules: a text,
          // the two ends of a range, a callback, and the state of the callback
          'max-params': ['warn', 5],
          // A character class of three ranges, such as A-Z, a-z, or '_', is one expression of 4 or 5 operators that
          // reads at a glance, while statements for each range would only add lines
          'sonarjs/expression-complexity': ['warn', { max: 5 }],
          'no-duplicate-imports': ['warn', { allowSeparateTypeImports: true }],
          'no-implicit-coercion': ['warn', { boolean: false }],
          // Replaced by the version of typescript-eslint, which exempts the numbers of a type of literal numbers, such as
          // the levels of a compression: such a type lists the values that it allows, which a constant per number would
          // only repeat
          'no-magic-numbers': 'off',
          '@typescript-eslint/no-magic-numbers': [
            'warn',
            { ignore: [-1, 0, 1], ignoreNumericLiteralTypes: true },
          ],
          'no-void': ['warn', { allowAsStatement: true }],
          'prefer-destructuring': [
            'warn',
            {
              VariableDeclarator: { array: false, object: true },
              AssignmentExpression: { array: false, object: false },
            },
          ],
          '@typescript-eslint/no-confusing-void-expression': [
            'warn',
            { ignoreArrowShorthand: true },
          ],
          '@typescript-eslint/restrict-template-expressions': [
            'warn',
            { allowBoolean: true, allowNullish: true, allowNumber: true },
          ],
          // A loop that ends in its middle, such as one that waits before it checks its end, reads best as while (true)
          // with a return there, and nobody writes this literal by mistake
          '@typescript-eslint/no-unnecessary-condition': [
            'warn',
            { allowConstantLoopConditions: 'only-allowed-literals' },
          ],
          // The alias src of vite.config.ts leads to files of the project, never to a package, while the module
          // resolution that the rule calls knows no alias, so the rule takes an import of src for a package missing
          // from package.json
          'sonarjs/no-implicit-dependencies': ['warn', { whitelist: ['src'] }],

          // Off because the code rules of the project prescribe what they reject
          // ai/project/base/docs/rules/code/TypeScript/rules/lib.md declares a class interface with interface and every
          // other type with type, while this rule asks for one of the two everywhere
          '@typescript-eslint/consistent-type-definitions': 'off',
          'no-console': 'off',
          'no-eq-null': 'off',
          'no-nested-ternary': 'off',
          'no-plusplus': 'off',
          'no-use-before-define': 'off',
          'no-warning-comments': 'off',
          'prefer-object-has-own': 'off',
          '@typescript-eslint/prefer-for-of': 'off',
          'sonarjs/bool-param-default': 'off',
          'sonarjs/fixme-tag': 'off',
          'sonarjs/no-nested-conditional': 'off',
          'sonarjs/no-undefined-assignment': 'off',
          'sonarjs/no-wildcard-import': 'off',
          'sonarjs/todo-tag': 'off',
          'sonarjs/void-use': 'off',

          // Off because following them clutters the code: forced order, forced shape, more nesting,
          // or data formats that the project has on purpose
          'init-declarations': 'off',
          'max-statements': 'off',
          'no-bitwise': 'off',
          'no-continue': 'off',
          'no-inline-comments': 'off',
          'no-ternary': 'off',
          'no-undefined': 'off',
          'no-underscore-dangle': 'off',
          'one-var': 'off',
          'sort-imports': 'off',
          'sort-keys': 'off',
          'sort-vars': 'off',
          'sonarjs/elseif-without-else': 'off',
          'sonarjs/file-header': 'off',
          'sonarjs/max-union-size': 'off',
          'sonarjs/pseudo-random': 'off',
          'sonarjs/shorthand-property-grouping': 'off',
          'sonarjs/too-many-break-or-continue-in-loop': 'off',

          // Off because two classes that belong together, such as Locker and LockerWithId, share private functions in one
          // file, which one file per class would have to export
          'max-classes-per-file': 'off',

          // Off because tsc reports the same
          '@typescript-eslint/no-unused-vars': 'off',
          'sonarjs/no-reference-error': 'off',
          'sonarjs/no-unused-function-argument': 'off',
          'sonarjs/no-unused-vars': 'off',
          'sonarjs/unused-import': 'off',

          // Replaces sonarjs/cyclomatic-complexity with the same limit, because that rule prints its message as long JSON
          complexity: ['warn', 10],
          'sonarjs/cyclomatic-complexity': 'off',

          // Replaced by the version of typescript-eslint, which exempts the public members of a class that implements an
          // interface and the methods that override those of a base class: the class must give them, also those that do
          // not use this, such as a getter of a constant
          'class-methods-use-this': 'off',
          '@typescript-eslint/class-methods-use-this': [
            'warn',
            {
              ignoreClassesThatImplementAnInterface: 'public-fields',
              ignoreOverrideMethods: true,
            },
          ],

          // Off because a getter of a literal lives once in the prototype, while a readonly field takes memory in every
          // object, so the choice depends on how many objects a class makes, which the rule cannot see
          '@typescript-eslint/class-literal-property-style': 'off',

          // Off because the code rejects NaN together with a number outside a bound by a negated comparison, such as
          // !(value <= MAX_NUMBER), while the form that the rule asks for, value > MAX_NUMBER, lets NaN pass
          'sonarjs/no-inverted-boolean-check': 'off',

          // Off because other rules of this config report the same: camelcase, max-lines,
          // max-lines-per-function, no-deprecated, prefer-regexp-exec, prettier
          'sonarjs/class-name': 'off',
          'sonarjs/deprecation': 'off',
          'sonarjs/function-name': 'off',
          'sonarjs/max-lines': 'off',
          'sonarjs/max-lines-per-function': 'off',
          'sonarjs/no-tab': 'off',
          'sonarjs/prefer-regexp-exec': 'off',
          'sonarjs/variable-name': 'off',
        },
      },
      {
        files: FILES.flatMap(o => TEST_FILES.map(testFiles => [o, testFiles])),
        rules: {
          // A test lists its cases with their expected values in full, so its length counts its cases, not complexity,
          // and a repeated expected value reads better in place than as a constant
          'max-lines': 'off',
          'sonarjs/no-duplicate-string': 'off',
          'max-lines-per-function': 'off',
          '@typescript-eslint/no-magic-numbers': 'off',
          '@typescript-eslint/no-empty-function': 'off',
          // A test holds addresses as inputs of the code that it checks, such as a javascript: address that a sanitizer
          // must reject, and opens none of them, so a script address or a page of http in a test runs and sends nothing
          'no-script-url': 'off',
          'sonarjs/no-clear-text-protocols': 'off',
          // A test runs its steps in order, each on the state that the steps before it left, so an await in a loop of a
          // test waits for each step on purpose, where the rule assumes operations that could run at the same time
          'no-await-in-loop': 'off',
          // A test throws, or rejects a promise with, each value that a throw or a rejection can carry, an error or
          // not, as an input of the code that it checks
          '@typescript-eslint/prefer-promise-reject-errors': 'off',
          '@typescript-eslint/only-throw-error': 'off',
          // A value that a test asserts by ! and that is missing fails the test with a TypeError at its first use, so
          // the assertion hides no defect there
          '@typescript-eslint/no-non-null-assertion': 'off',
        },
      },
      {
        files: FILES.map(o => [o, '**/*.{perf,variants,stress}.*.ts']),
        rules: {
          // A perf test measures and logs by design. A random test checks in the function that createTestVariants gets,
          // and the rule does not follow the calls as deep as that
          'sonarjs/assertions-in-tests': 'off',
        },
      },
    )

/**
 * Turns on every rule of Sonar, because its recommended config leaves out rules such as nested-control-flow
 */
function allSonarRules() {
  return Object.fromEntries(
    Object.keys(sonarjs.rules).map(name => [`sonarjs/${name}`, 'warn']),
  )
}

/**
 * Makes the rules of a config report warnings, because a linter points at problems and should never refuse a commit
 */
function toWarnLevel(config) {
  return {
    ...config,
    rules: Object.fromEntries(
      Object.entries(config.rules ?? {}).map(([name, value]) => [
        name,
        Array.isArray(value)
          ? [toWarnSeverity(value[0]), ...value.slice(1)]
          : toWarnSeverity(value),
      ]),
    ),
  }
}

function toWarnSeverity(severity) {
  return severity === 'off' || severity === 0 ? severity : 'warn'
}
