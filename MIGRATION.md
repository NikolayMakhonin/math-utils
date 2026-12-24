# Migration guide

This guide lists only the changes after which your code still compiles and passes the type check, but works differently. Find the functions that you use and check your calls.

## From version 5 to 6

### `getNormalizedObject`

The copy keeps the order of the keys. Version 5 sorted them. If equal data must give the same JSON text, for example in a cache key, turn the sorting on:

```ts
JSON.stringify(getNormalizedObject(data, { sortKeys: true }))
```

### `urlGetString`, `urlGetBoolean`, `urlGetInt`, `urlGetFloat`

The name of the parameter must match exactly. Version 5 ignored case and characters like `-`, so `someName` also found `some-name`. To keep that, pass `looseNames`:

```ts
urlGetString('someName', url, { looseNames: true })
```

If the URL contains the parameter several times, the last value counts. In version 5 it was the first one, which you can still get from `urlGetStrings`:

```ts
urlGetStrings('name', url)?.[0]
```

### `urlGetInt`, `urlGetFloat`, `urlParamToInt`, `urlParamToFloat`

A value that is not entirely a number gives `null`. Version 5 read `10px` as 10 and `1,5` as 1. The two functions for integers also give `null` for a fraction such as `1.5`, which version 5 read as 1. The other two also give `null` for `Infinity` and for a number that is too large, such as `1e1000`, which version 5 read as `Infinity`. If you need such values, take the text from `urlGetString` and parse it yourself.

### `createUniquePseudoRandom`

The numbers come in another order than in version 5, even for the same `count` and `startFrom`, and the default `count` is 1073741823 instead of 268435446. If you started a sequence with version 5 and saved its last number, do not continue it from there, because you can get numbers that it has already given.

### `Random`

`clone()` of a generator with a seed returns a copy that goes on from the same place: its next number is also the next number of the original. In version 5 the copy always started from the first number of the seed. If you clone a generator that has already given numbers, and you need them from the start, create a new one:

```ts
new Random(rnd.seed)
```

### `min`, `max`, `minMax`, `numberMod`

They throw for `NaN`. Version 5 returned `NaN`. If your code checks the result for `NaN`, check the number before the call instead:

```ts
const value = parseFloat(text)
const percent = Number.isNaN(value) ? null : minMax(value, 0, 100)
```

`minMax` also throws if `min` is greater than `max`. Version 5 returned `max`. For example, `minMax(index, 0, items.length - 1)` throws for an empty list, so check the list before the call.

`numberMod` also throws if the value is infinite, or if `mod` is not a finite number above 0. Version 5 returned a number or `NaN` in these cases.

### `convertTimeZone`

It treats `date` as a moment, such as `new Date()`, and the result shows in `timeZoneFrom` the time of `timeZoneTo` at that moment. In version 5 the result could be an hour off near a change of the clocks. If you pass a time that a person typed, for example `new Date('2024-03-10T01:30:00Z')` for 01:30 in New York, convert it to UTC first. Otherwise the time in the other time zone can be an hour off near a change of the clocks:

```ts
const moment = convertTimeZone(typedDate, 'America/New_York', 'UTC')
const dateInKyiv = convertTimeZone(moment, 'UTC', 'Europe/Kiev')
```

### `TaskRepeated`, `createTaskRepeated`, `withRetry`

The repetition ends if `repeatStrategy` or its `delay` function returns nothing or an object without `delay`. Version 5 repeated at once in these cases. Set the delay to `-1` to repeat at once, or to `0` to repeat after a timer of 0 ms:

```ts
repeatStrategy: () => ({
  delay: async () => {
    await waitForNextMessage()
    return -1
  },
})
```

The `status` that `repeatStrategy` gets starts anew with every `run()`. In version 5 its counters, such as `totalStarts`, went on from the previous run. If your strategy subtracts the value that a counter had at the start of the run, remove that.

`run({ immediate: true })` only removes the wait before the next execution. If the strategy stops or skips that execution, the task does not run. Version 5 ran it once anyway.

### `mergeRepeatStrategies`

The first strategy that sets a value wins. In version 5 it was the last one. If one strategy must override another one, pass it before the other.

### `consoleReplace`, `withConsoleReplace`, `consoleIntercept`

They also replace `dir`, `dirxml`, `table`, `group`, `groupCollapsed`, `groupEnd`, `time`, `timeEnd`, `timeLog`, `count`, `countReset`, and `clear`. If your handler prints only the levels that it knows, these calls print nothing. Pass on every level that you do not handle:

```ts
consoleReplace((console, level, args) => {
  if (level === 'log') {
    // Your code for console.log
    return
  }
  console[level](...args)
})
```

`consoleIntercept` hides these calls too, as it hides `console.log`. To print one of them anyway, save its method before you call `consoleIntercept`, for example `const { table } = console`.

### `getNormalizedObject`, `deepCloneJsonLike`, `deepEqualJsonLike`, `deepEqualJsonLikeMap`, `compareJsonLike`, `getJsonKey`, `getHashKey`

They throw for a value that JSON cannot hold: a `Date`, an instance of a class, a function, `NaN`, or `Infinity`. Version 5 accepted most of them. Convert such values before the call, for example a date with `toISOString()`. This also applies to the arguments of a function that you cache with `createFileCacheOptions`, unless you pass your own `converterInput`.

### `repeatStrategyRetry`, `randomInt`, `randomItems`, `randomBoolean`, `Random`, `getRandomFunc`, `truncateString`, `formatAny`, `delay`, `withTimeout`, `timeoutAbortController`, `getDateInet`, `TimeLimitPool`, `clockReal`, `ClockMock`, `waitClockTimeMock`

They throw for some numbers that version 5 accepted, so correct these numbers before the call:

- `repeatStrategyRetry`: `maxRetries: Infinity`. Pass `null` for retries without a limit.
- `randomInt`: a bound that is not an integer.
- `randomItems`: a `count` that is negative or not an integer.
- `randomBoolean`: a probability below 0 or above 1.
- `Random` and `getRandomFunc`: a seed that is not an integer.
- `truncateString` and `formatAny`: a negative `maxLength`, `maxDepth`, `maxItems`, or `maxStringLength`. Version 5 took it as 0.
- `delay`, `withTimeout`, `timeoutAbortController`, `getDateInet`, `TimeLimitPool`, and `setTimeout` of `clockReal` and `ClockMock`: a time above 2147483647 ms, which is about 24.8 days. The timers of browsers and Node.js cannot wait that long, so with them such a wait ended too early in version 5. All these functions throw for `NaN` too, and `TimeLimitPool` for a negative `time`.
- `ClockMock` and `waitClockTimeMock`: `Infinity` in `setValue`, `addValue`, or `timeout`. To run all timers of the mock, call `await waitClockTimeMock(clock.time)`.

### `Pool`, `PoolMult`, `PoolMap`, `Pools`, `DependentPool`, `TimeLimitPool`, `poolWait`, `ObjectPool`, `StackPool`

They throw for a count that is negative or not an integer, such as `0.5` or `Infinity`. Version 5 accepted most of such counts. To take or release everything, pass the real number, for example `pool.release(pool.releaseAvailable)`. The same applies to the `size` of `allocate`. To create as many objects as fit into the pool, call it without a `size`.

`release` of `ObjectPool` and `StackPool` throws if `start` or `end` is negative or not an integer, and if `start` is greater than `end`, which is the length of the array by default. Version 5 released nothing when `start` was greater than `end`, so skip the call in this case.

### `Locker`, `LockerWithId`

If you call `lock` inside an operation of the same lock (for `LockerWithId`, with the same id), the call waits until this operation ends. If the operation waits for that call, neither of them ever ends. Version 5 ran such a call at once if it came before the first `await` of the operation. Inside an operation, call your function directly, without another `lock`.

`hasQueued` is `true` inside an operation from its start. In version 5 it was `false` before the first `await`.

Two more changes apply only to `Locker`, because `LockerWithId` already worked this way:

- If an operation fails and you ignore the promise of `lock`, the error is reported as an unhandled rejection, which ends a Node.js process by default. Version 5 lost the error if nothing else was running. Handle the error, for example `locker.lock(save).catch(console.error)`.
- The next operation starts before your code after `await locker.lock(...)` continues. In version 5 your code continued first. Move into the operation everything that must happen before the next one starts.

### `toLazyFunc`

After a call whose promise rejects, the next call runs the function again. Version 5 gave the same rejection to every later call. If the function must run only once, use `Lazy`:

```ts
const lazy = new Lazy({ func, persistValue: true, persistError: true })
const value = await lazy.run()
```

### `withTimeout`

It rejects as soon as the timeout or the abort comes, even if your function ignores the signal. Version 5 waited for such a function and returned its result. Now the function goes on after the rejection, and its result is lost. Make the function stop by the signal, or let it release everything that it creates.

### `withAbortSignal`

If the signal was aborted before the call, `onAbort` is not called, and the call only throws the reason of the signal. Version 5 called `onAbort` first. If `onAbort` releases something, create it inside `func`, which does not run in this case either.

### `getStackTrace`

The first line is the code that called `getStackTrace`. In Node.js and Chrome, version 5 put the line of `getStackTrace` itself before it. If your code drops the first line, remove that.

### `createWorkerConnectPool`, `createWorkerFunctionClient`, `createWorkerFunctionServer`

`createWorkerConnectPool` ends a worker when all calls that run in it are cancelled, and also when an error in the worker is not caught. Version 5 kept such a worker. Check these things:

- The function of a cancelled call stops at once, so it does not finish its work and does not clean up after itself.
- The next calls cannot use what earlier calls left in the variables of the worker.
- `createWorker` can be called again with the same index, so it must create a new worker every time.

In Node.js, an error that is not caught also ends a worker that you connect without the pool. Create a new worker after its `error` event.

If the signal of a call was aborted before the call, the call rejects with the reason of the signal. In version 5 it rejected with a `WorkerError` of the type `closed`.

### `matchNumber`, `matchRange`, `matchRangeDate`, `matchOr`, `matchOrPipe`

- `matchNumber` accepts a fraction only with `float: true`. Version 5 accepted it without that.
- `matchRange` accepts any integers by default and applies `min`, `max`, and `float`. Version 5 ignored these options and accepted only dates within 10 years of the call. To check dates, use `matchRangeDate`.
- `matchRangeDate` accepts only dates from 2020 to 15 minutes after the call. Version 5 accepted all dates within 10 years of the call. For other dates, pass `{ common: { min, max } }`.
- `matchOr` and `matchOrPipe` without arguments match nothing. In version 5 they matched every value.

### `exec`

If the exit code is not 0, the message of the error is `[exec] command (...) exited with code 3`, followed by the output of the command. In version 5 it was `[exec][exit] code: 3`. The error is an `ExecError` now. If your code reads the exit code from the message, take it from the property `code` instead:

```ts
if (error instanceof ExecError && error.code === 3) {
  // Your code for this exit code
}
```

`exec` waits until the output of the command ends. Version 5 did not. If the command leaves a program running in the background, `exec` now waits for that program too. To prevent this, redirect the output of that program in the command, or, if you do not need the output of the command at all, pass `{ stdio: 'ignore' }`.

### `walkPaths`

If a path in `paths` does not exist, the call rejects with an `ENOENT` error. Version 5 skipped such a path. To skip it, return `true` from `handleError`:

```ts
walkPaths({ paths, handleError: error => error.code === 'ENOENT' })
```

With `walkLinks`, `handlePath` is called once for a link, with the `stat` of the link. Version 5 called it twice, first with the `stat` of the file or folder that the link leads to. If your handler handles only `stat.isFile`, it no longer gets the files behind links. Check for a link to a file too:

```ts
const isLinkToFile =
  stat.isSymbolicLink && itemStat.countFiles === 1 && itemStat.countDirs === 0
```

### `createMatchPath`

With `rootDir`, a glob that ends with a slash, such as `build/`, matches only folders. Version 5 ignored the slash. The returned function learns from its new second argument whether a path is a folder, so pass this argument, or remove the slash from the glob:

```ts
const matchPath = createMatchPath({ globs: ['build/'], rootDir })
matchPath(path, isDirectory)
```

`walkPaths` passes this argument to its `matchPath`. If you wrap the function in your own, pass the argument on.

### `loadGlobs`, `globGitIgnoreToPicomatch`, `globToRelative`

They read the lines of a file with patterns as git reads `.gitignore`. Version 5 read some of them differently:

- A pattern with a slash at the start or in the middle, such as `/build` or `src/generated`, matches only from the folder of its file. Version 5 matched `src/generated`, and also `/build` if the file was in a subfolder, at any depth below that folder. To match at any depth, write `**/src/generated`.
- `{`, `}`, `(`, `)`, and `|` are ordinary characters. In version 5, `*.{js,ts}` matched both extensions. Write two lines instead.

`globToRelative` takes a line as it is written in the file and converts it itself, also when `relativePath` is empty. Do not call `globGitIgnoreToPicomatch` before it.
