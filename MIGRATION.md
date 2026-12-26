# Migration guide

This guide lists only the changes after which your code still compiles and passes the type check, but works differently. Search it for the names of the functions and classes that you use, and check the places of your code that use them.

## From version 5 to 6

### `getNormalizedObject`

The returned object has its keys in the same order as the object that you pass, also in nested objects. Version 5 sorted the keys. If two objects that differ only in the order of their keys must give the same JSON text, turn the sorting on:

```ts
JSON.stringify(getNormalizedObject(data, { sortKeys: true }))
```

`getJsonKey` and `getHashKey` sort the keys themselves, as in version 5.

### `urlGetString`, `urlGetBoolean`, `urlGetInt`, `urlGetFloat`

These functions find a parameter of the URL only by its exact name. In version 5 `someName` also found `SOMENAME` and `some-name`, because version 5 compared the names in lower case and without characters such as `-` and `.`. To find such names too, pass `looseNames`:

```ts
urlGetString('someName', url, { looseNames: true })
```

If the URL has the parameter several times, such as `?name=1&name=2`, they take its last value. Version 5 took the first one. If you need the first one, take it from `urlGetStrings`, which returns all values as texts:

```ts
const text = urlGetStrings('name', url)?.[0]
const number = urlParamToInt(urlGetStrings('count', url)?.[0])
```

### `urlGetInt`, `urlGetFloat`, `urlParamToInt`, `urlParamToFloat`

For some texts these functions now return `null`, while version 5 returned a number:

- All four functions, for a text that is not entirely a number. For `10px` version 5 returned 10, and for `1,5` it returned 1.
- `urlGetInt` and `urlParamToInt`, for a number with a fraction, such as `1.5`. Version 5 returned 1.
- `urlGetInt` and `urlParamToInt`, for an integer that is too large for JavaScript to hold exactly, such as `9007199254740993`. Version 5 returned a rounded number.
- `urlGetFloat` and `urlParamToFloat`, for `Infinity` and for a number that is too large for JavaScript, such as `1e1000`. Version 5 returned `Infinity`.

If you need the same number as version 5 returned, get the text with `urlGetString`, and pass it to `parseInt(text, 10)` or to `parseFloat(text)`.

### `createUniquePseudoRandom`

The numbers come in another order than in version 5, also for the same `count` and `startFrom`. If you pass no `count`, it is 1073741823. In version 5 it was 268435446.

If you have saved the last number of a sequence of version 5 to continue it later, do not pass this number as `startFrom`. The new order would give numbers again that this sequence has already given. Continue it as version 5 did, with the `count` of this sequence, which is 268435446 if you passed none:

```ts
nextNumber = (lastNumber + 1073741789) % count
```

### `Random`

`clone()` of a `Random` with a seed now returns a copy that goes on from the same place: its next numbers are the same as the next numbers of the original. In version 5 the copy started again from the first number of the seed. If you need a copy that starts from the first number, create a new `Random` with the same seed:

```ts
new Random(rnd.seed)
```

### `min`, `max`, `minMax`, `numberMod`

These functions throw if one of the numbers that you pass is `NaN`. Version 5 returned `NaN`. If your code checks the result for `NaN`, check the number before the call instead:

```ts
const value = parseFloat(text)
const percent = Number.isNaN(value) ? null : minMax(value, 0, 100)
```

`minMax(value, lowest, highest)` also throws if `lowest` is greater than `highest`. Version 5 returned `highest`. For example, `minMax(index, 0, items.length - 1)` throws if `items` is empty, so do not call it for an empty list.

`numberMod(value, mod)` also throws if `value` is infinite, or if `mod` is not a finite number greater than 0. Version 5 returned a number or `NaN`.

### `convertTimeZone`

What you have to do depends on the date that you pass:

- If it is a real moment, such as `new Date()`, change nothing. The result is correct. In version 5 it could be an hour off near the start and the end of summer time.
- If it holds a time that a person typed, convert it in two steps, through `UTC`. In one step, the result can be an hour off near the start and the end of summer time. That was so in version 5 too, but at other hours, so a time that came out right in version 5 can now come out wrong.

For example, a person types 01:30 on March 10, 2024 for New York, and you keep it as a date whose UTC time is 01:30. These are the two steps to the time in Kyiv:

```ts
const typedDate = new Date('2024-03-10T01:30:00Z')
const moment = convertTimeZone(typedDate, 'America/New_York', 'UTC')
const dateInKyiv = convertTimeZone(moment, 'UTC', 'Europe/Kiev')
```

The UTC time of `dateInKyiv` is 08:30, which is the right time in Kyiv. The UTC time of the result in one step, `convertTimeZone(typedDate, 'America/New_York', 'Europe/Kiev')`, is now 07:30, which is wrong. In version 5 it was 08:30.

### `TaskRepeated`, `createTaskRepeated`, `createTaskRepeatedThrottled`, `withRetry`

The task repeats only if your strategy gives a delay. In two cases the repetition now ends, while version 5 repeated the task at once:

- `repeatStrategy` returns nothing, or an object without `delay`.
- `delay` is a function, and this function returns nothing, or an object without `delay`.

If the task has to repeat at once, set `delay: -1`, or return `-1` from the function:

```ts
repeatStrategy: () => ({
  delay: async () => {
    await waitForNextMessage()
    return -1
  },
})
```

The `status` that `repeatStrategy` gets counts only the executions of the current repetition. In version 5 its counters, such as `totalStarts`, also counted the executions of earlier repetitions of the same task. If your strategy subtracts them, remove the subtraction.

`run({ immediate: true })` only removes the wait before the next execution. If the strategy stops or skips this execution, your function is not called. If the repetition ends without any execution, `run()` rejects. Version 5 called your function once in any case.

### `createTaskRerun`, `createTaskThrottled`, `createTaskRepeated`, `createTaskRepeatedThrottled`, `TaskWithRerun`, `TaskThrottled`, `TaskRepeated`, `withRetry`

Each of the functions `createTask...` returns an object with several tasks. This entry concerns three of these tasks: `rerun`, which is a `TaskWithRerun`, `throttled`, which is a `TaskThrottled`, and `repeated`, which is a `TaskRepeated`.

- If you call `run()` of `rerun` or `repeated` while the task runs, your function is now called at least once after this call, unless your strategy stops the repetition. In version 5 such a call only waited for the run in progress and returned its result. If you only want to wait, call `waitIdle()`.
- If you abort `throttled` or `repeated`, by `abort()` or by the option `abortSignal`, their `run()` now rejects with the reason of the abort. `withRetry` does the same if its `abortSignal` aborts. In version 5 they could instead return the last result, or reject with the last error of your function.
- `abort()` of `repeated` ends the repetition. In version 5 the next execution started at once. If you want to abort only the execution in progress, call `abort()` of the task `base`, which `createTaskRepeated` returns too.
- `waitIdle()` of `throttled` also waits for the planned execution, and `waitIdle()` of `repeated` waits until the repetition ends. In version 5 they waited only for the execution in progress. If the repetition has no end, `waitIdle()` now waits until you call `abort()`. If you want to wait only for the execution in progress, call `wait()`.

### `mergeRepeatStrategies`, `repeatStrategyRetry`

If several strategies decide the same thing in different ways, the first one that you pass wins. In version 5 it was the last one. So pass the strategy that must override the others first. Strategies decide two things, and this rule applies to each of the two separately:

- The first strategy that returns `stop: true` or `skipRun: true` decides whether the next execution comes. `stop: false` and `skipRun: false` decide nothing. In version 5 they cancelled the `true` of the strategies before them.
- The first strategy that gives a `delay` decides when the task repeats. If its `delay` is a function that returns nothing, the next strategy decides. The `delay` functions after the one that has decided are not called. Version 5 called all of them at the same time.

After a success, and after the last retry, `repeatStrategyRetry` decides nothing. Version 5 ended the repetition there, also if another strategy gave a delay. Now this other delay applies, so the task can repeat without an end, also after a success. If your other strategy only has to wait for something before a retry, put it before `repeatStrategyRetry`, and let its `delay` function return nothing:

```ts
mergeRepeatStrategies(
  // waitForNetwork is your async function. It returns nothing, so repeatStrategyRetry decides the delay after it
  () => ({ delay: waitForNetwork }),
  repeatStrategyRetry({ maxRetries: 3, delays: [1000] }),
)
```

### `consoleReplace`, `withConsoleReplace`, `consoleIntercept`

These functions now also replace the methods `dir`, `dirxml`, `table`, `group`, `groupCollapsed`, `groupEnd`, `time`, `timeEnd`, `timeLog`, `count`, `countReset`, and `clear` of the console.

With `consoleReplace` and `withConsoleReplace`, your handler gets the calls of these methods too. Its second argument is the name of the called method, and its first argument holds the original methods. Such a call prints nothing unless your handler calls the original method. So let your handler do this for every method that it does not handle in another way:

```ts
consoleReplace((console, level, args) => {
  if (level === 'log') {
    // Your code for console.log
    return
  }
  console[level](...args)
})
```

With `consoleIntercept`, these methods now print nothing, like `console.log`. If you need one of them, save the original method before you call `consoleIntercept`, for example `const { table } = console`, and call `table(data)`.

### `getNormalizedObject`, `deepCloneJsonLike`, `deepEqualJsonLike`, `deepEqualJsonLikeMap`, `compareJsonLike`, `getJsonKey`, `getHashKey`

These functions throw when they find one of these in your data: an object of a class, such as a `Date` or a `Map`, a function, a symbol, a bigint, `NaN`, or `Infinity`. They still accept `undefined`. Version 5 threw only for a few of these. In most cases it went on, for example:

- The copy that `deepCloneJsonLike` returned held the same `Date` object as your data.
- `getJsonKey` wrote `null` in place of `NaN`.
- `deepEqualJsonLike` returned `false` for two `Date` objects with the same date.

Convert such values before the call, for example a date with `toISOString()`.

A cache with `createFileCacheOptions` makes its keys with `getHashKey`, so the `input` that you pass to `getOrCreate` must not contain such values either. If you pass your own `converterInput`, this limit does not apply.

### Numbers outside of the allowed range

These functions throw if you pass them a number that is not allowed. `NaN` is never allowed. Version 5 checked only a part of these numbers. The list names each function, its number, and what is allowed for it:

- `repeatStrategyRetry`: `maxRetries` - an integer, 0 or greater; `maxTotalTime` - 0 or greater; `jitter` - a finite number, 1 or greater. If the retries have no limit, pass `null` as `maxRetries`, not `Infinity`.
- `createUniquePseudoRandom`: `count` - an integer from 1 to 1073741823; `startFrom` - an integer from 0 to `count - 1`.
- `randomInt`: both bounds - integers.
- `randomItems`: `count` - an integer, 0 or greater.
- `randomBoolean`: the probability - from 0 to 1.
- `randomIndexWeighted`: the length - an integer, 0 or greater.
- `Random`, `getRandomFunc`: the seed - an integer.
- `truncateString`: `maxLength` - 0 or greater. Version 5 took a negative number as 0.
- `formatAny`: `maxDepth`, `maxItems`, `maxStringLength` - 0 or greater. Version 5 took a negative number as 0.
- `delay`, `withTimeout`, `timeoutAbortController`, `workerRequest`, `getDateInetRange`, `dateSyncStart`, the delays of tasks, and `setTimeout` of all clocks, such as `clockReal.time`: the time - at most 2147483647 ms, about 24.8 days. Browsers and Node.js have no timer for a longer time. In version 5 such a timer ended at once.
- `TimeLimitPool`: `time` - from 0 to 2147483647 ms.
- `waitPageStable`: `stableTime` - less than `timeout`.
- `ClockMock`, `ClockTimeMock`, `ClockDateMock`, `waitClockTimeMock`: all times and dates - finite numbers. If you want to run all timers of a mock `clock`, call `await waitClockTimeMock(clock.time)`.
- `Cache`, `createFileCacheOptions`: `totalSize` - two numbers, where the first is 0 or greater and the second is not less than the first. If you set `totalSize`, every size that `getSize` returns - 0 or greater.

### `Pool`, `PoolMult`, `PoolMap`, `PoolWrapper`, `Pools`, `DependentPool`, `TimeLimitPool`, `poolWait`, `poolRunWait`, `poolRunThrow`, `poolsCanHold`, `poolsHold`, `poolsRelease`, `ObjectPool`, `ObjectPoolWrapper`, `StackPool`

Every count that you pass to them must be an integer, 0 or greater. For any other count, such as `-1`, `0.5`, `Infinity`, or `NaN`, they throw. Version 5 accepted most of these counts. If you want to take or to release everything, pass the real count: `pool.hold(pool.holdAvailable)` or `pool.release(pool.releaseAvailable)`.

The `size` that you pass to `allocate` of an `ObjectPool` must also be an integer, 0 or greater. If you want to create as many objects as fit into the pool, call `allocate()` without a `size`.

`release(objects, start, end)` of `ObjectPool` and `StackPool` throws if `start` or `end` is negative or not an integer, and if `start` is greater than `end`. Without an `end`, the length of `objects` counts as the end. Where `start` was greater than `end`, version 5 released nothing, so do not call `release` there.

### `PriorityQueue`, `poolWait`, `poolRunWait`, `ObjectPool`, `ObjectPoolWrapper`, `walkPaths`, `createTestE2e`, `createTestE2eVariants`

The calls of these functions, and of the methods of these classes such as `run`, wait in a queue, and you can pass a priority to each call. Calls with the same pool wait in one queue, and so do the calls of one `ObjectPool`. The call with the smallest priority starts first: -1 before 0, and 0 before 1. Calls with equal priorities start in the order in which you made them. All this is the same as in version 5.

What has changed is the priority of a call to which you pass none, or `null`. It is now 0, the same as with `priorityCreate(0)`. In version 5 it was the number of the call in the queue: 1 for the first call, 2 for the second, and so on. The calls to which you passed a priority were counted too.

For example, a queue has already had 100 calls, and you make four more:

```ts
queue.run(a) // The priority is 0 now. In version 5 it was 101
queue.run(b, priorityCreate(-1))
queue.run(c, priorityCreate(0))
queue.run(d, priorityCreate(1))
```

Now they start in the order `b`, `a`, `c`, `d`. In version 5 the order was `b`, `c`, `d`, `a`.

So check every queue where you pass a priority to some calls and no priority to others. If a call without a priority must still start after the others, pass it a priority with a larger number than theirs. In the example, `priorityCreate(2)` for `a` gives the order of version 5 again.

If you create priorities with a parent, also check the queues where some calls get `parent` itself, and others get `priorityCreate(1, parent)`, for example. `parent` counts as `priorityCreate(0, parent)` now, so the calls with `parent` start before the others. In version 5 the number of the call stood in place of this 0, so the calls with `parent` mostly started after the others. If this must stay so, pass `priorityCreate(2, parent)` in place of `parent`.

Nothing has changed for a queue if you pass no priority to any of its calls, or if you pass a priority without a parent to all of them. The one exception is the queue of a pool that `walkPaths` uses at the same time, which is `poolFs` by default. `walkPaths` passes priorities to its own calls, also if you pass no priority to `walkPaths`. If your other calls with this pool have no priority, or `priorityCreate(0)`, they now start before the waiting calls of `walkPaths`. In version 5 they started after the calls of `walkPaths`. If this must stay so, pass `priorityCreate(1)` to your calls.

### `Locker`, `LockerWithId`

For `LockerWithId`, everything below applies to calls with the same id.

`lock(func)` always runs `func` after the end of every earlier call. If `func` itself calls `lock` of the same locker, this inner call waits until `func` has ended. So if `func` waits for the inner call, neither of them ever ends. Version 5 ran the inner call at once if it came before the first `await` of `func`. Inside `func`, call the other function directly, without `lock`.

`hasQueued` of a `Locker`, and `hasQueued(id)` of a `LockerWithId`, are `true` from the start of `func`. In version 5 they were still `false` while `func` ran up to its first `await`.

Two more changes concern only `Locker`. `LockerWithId` worked this way in version 5 too:

- If `func` rejects and you ignore the promise of `lock`, the error is reported as an unhandled rejection, which ends a Node.js process by default. Version 5 lost the error if no other call was running or waiting at the time of your call. Handle the error, for example `locker.lock(save).catch(console.error)`.
- When `func` ends, the next waiting call starts before your code after `await locker.lock(func)` goes on. In version 5 your code went on first. If something must happen before the next call starts, do it at the end of `func`.

### `toLazyFunc`

`toLazyFunc(func)` returns a function that calls `func` once and then keeps its result. If the promise of `func` rejects, the next call of the returned function now calls `func` again. In version 5 it did not call `func` again, and every later call rejected with the first error. If `func` must never be called a second time, use `Lazy`:

```ts
const lazy = new Lazy({ func, persistValue: true, persistError: true })
const value = await lazy.run()
```

### `withTimeout`

`withTimeout` rejects as soon as the timeout has passed or the signal is aborted, also if your function does not stop. In version 5 it waited until your function ended, and returned its result. Now your function still runs to its end after the rejection, but nobody gets its result. So make your function stop when the signal that it gets is aborted. If it cannot stop, let it close or delete at its end everything that it has opened or created, because your other code does not get its result any more.

### `withTimeout`, `timeoutAbortController`, `workerRequest`, `getDateInetRange`, `dateSyncStart`

If a timeout passes, its error is now a `TimeoutError`. In version 5 it was an `AbortError`, the same class as after an abort. So look at every place where your code checks `error instanceof AbortError`. If this place must also handle a timeout, check for a `TimeoutError` too:

```ts
try {
  await withTimeout(signal => loadUser(signal), { timeout: 10000 })
} catch (error) {
  if (error instanceof TimeoutError) {
    // The server did not answer within 10 seconds
  }
}
```

`dateSyncStart` passes this error to your `onMeasure`.

`SUPPRESS_ABORT_ERROR` does not drop a `TimeoutError`. So after a timeout, `promise.catch(SUPPRESS_ABORT_ERROR)` now rejects.

If your function in a task, for example in `createTaskRepeated`, fails with a `TimeoutError`, the task writes it with `console.error`. In version 5 the task wrote the `AbortError` of a timeout with `console.warn`, or not at all if you passed `logLevel: LogLevel.error`. If you do not want to see timeouts in the console, let `logFuncError` return `false` for them:

```ts
logFuncError: error => (error instanceof TimeoutError ? false : null)
```

### `withAbortSignal`, `delay`

These changes concern calls with a signal that is already aborted at the time of the call.

`withAbortSignal` throws the reason of the signal and calls neither `func` nor `onAbort`. Version 5 called `onAbort` before the throw. If `onAbort` closes or deletes something, create it inside `func`, so that nothing is left open when `onAbort` is not called.

`delay` rejects with the reason of the signal, whatever time you pass. In version 5 it resolved if the time was 0, negative, `null`, or `undefined`.

### `getStackTrace`

The first line of the result shows the place in your code that called `getStackTrace`. In Node.js and in Chrome and other Chromium browsers, version 5 returned one more line before it, with `getStackTrace` itself. If your code removes this line, stop removing it.

### `createWorkerConnectPool`, `createWorkerFunctionClient`, `createWorkerFunctionServer`

The pool of `createWorkerConnectPool` ends a worker in two cases in which version 5 kept it:

- All calls that the worker has at this moment are aborted by their signals. The functions of these calls stop in the middle of their work, so they do not close or delete what they have opened or created, and the calls reject. In version 5 a function that ignored its signal ran to its end, and its call returned the result.
- Something throws in the worker, and nothing catches the error. All calls that the worker has at this moment reject with this error. In version 5 they could wait without end.

The next call can then get a new worker. So check two things. A function in a worker must not need what earlier calls have left in the variables of the worker. And `createWorker` must create a new worker every time, because the pool can call it again with the same index.

In Node.js, an error that nothing catches in the worker now also ends a worker that you connect without the pool. In version 5 this worker went on running. Create a new worker after the `error` event of the old one.

If the signal of a call is already aborted at the time of the call, the call rejects with the reason of the signal. In version 5 it rejected with a `WorkerError` of the type `closed`.

### `matchNumber`, `matchRange`, `matchRangeDate`, `matchOr`, `matchOrPipe`, `matchUuid`

- `matchNumber()` without options no longer matches a number with a fraction, such as 1.5. If it must match, call `matchNumber({ float: true })`.
- `matchRange` matches an array `[from, to]` of two integers of any size, and applies its options `min`, `max`, and `float`. Version 5 ignored these options and matched only an array of two dates in milliseconds, each at most 10 years before or after the call. If you check dates, use `matchRangeDate`.
- `matchRangeDate` matches only dates from the start of 2020 to 15 minutes after the call. Version 5 matched dates up to 10 years before or after the call. If you need other dates, pass `{ common: { min, max } }`.
- `matchOr` and `matchOrPipe` match nothing if you pass no expected values, for example with an empty list in `matchOr(...list)`. In version 5 they matched every value.
- `matchUuid` matches only a text that is a UUID and nothing else. Version 5 also matched some longer texts, such as a UUID followed by other characters.

### `exec`

If the command starts a program and leaves it running in the background, `exec` now waits until this program ends too, because the program can still write to the output of the command. Version 5 waited only for the command. If you do not want to wait for the program, redirect its output, for example `start-server > server.log 2>&1 &` in a Linux shell. If you do not need the output of the command either, pass `{ stdio: 'ignore' }` to `exec`.

If the exit code of the command is not 0, `exec` rejects with an `ExecError`. Its message is `[exec] command (...) exited with code 3`, followed by the output of the command. In version 5 the message was `[exec][exit] code: 3`. If your code reads the exit code from the message, take it from the property `code` instead:

```ts
if (error instanceof ExecError && error.code === 3) {
  // Your code for this exit code
}
```

### `walkPaths`

If one of the `paths` does not exist, `walkPaths` rejects with an `ENOENT` error. Version 5 skipped this path. If you want to skip it, return `true` from `handleError`:

```ts
walkPaths({ paths, handleError: error => error.code === 'ENOENT' })
```

With `walkLinks: true`, `walkPaths` calls `handlePath` once for each link, and `stat` is that of the link itself. Version 5 made two calls for a link, the first one with the `stat` of the file or folder to which the link leads. So if your `handlePath` handles only items with `stat.isFile`, it now misses the files to which links lead. Handle these links too:

```ts
const isLinkToFile =
  stat.isSymbolicLink && itemStat.countFiles === 1 && itemStat.countDirs === 0
```

`stat.mtimeMs` and `maxFileDateModified` are whole milliseconds. In version 5 they had a fraction, such as `1735100000000.1234`. If you compare them with a date that you stored with version 5, compare with `Math.floor(storedDate)`.

### `createMatchPath`

If you pass `rootDir`, a glob that ends with a slash, such as `build/`, matches only folders. Version 5 ignored the slash, so this glob matched files too. The function that `createMatchPath` returns now has a second argument, which tells whether the path is a folder. Without this argument, a glob with a slash at the end matches nothing. So pass the argument, or remove the slash from the glob:

```ts
const matchPath = createMatchPath({ globs: ['build/'], rootDir })
matchPath(path, isDirectory)
```

If you give this function to `walkPaths` as its option `matchPath`, `walkPaths` passes the second argument itself. If you put a function of your own between them, pass both arguments on.

### `loadGlobs`, `globGitIgnoreToPicomatch`, `globToRelative`

These functions convert the lines of a file such as `.gitignore`. In `loadGlobs` this concerns only globs with `valueType: 'file-contains-patterns'`. Two kinds of lines now match the same paths as in git, while version 5 matched more:

- A line with a slash at the start or in the middle, such as `/build` or `src/generated`, matches only this path, counted from the folder of the file. In version 5 `src/generated` also matched in every subfolder, and so did `/build` if the file itself was in a subfolder. If the line must match in every folder, write `**/build` or `**/src/generated`.
- `{`, `}`, `(`, `)`, and `|` are ordinary characters. In version 5 the line `*.{js,ts}` matched both extensions. Write the two lines `*.js` and `*.ts` instead.

`globToRelative(glob, relativePath)` now converts the line itself, also if `relativePath` is empty. So pass the line as it stands in the file. If you call `globGitIgnoreToPicomatch` before `globToRelative`, remove this call.

### `FileStorage`, `FileStatStorage`

They throw for a key whose file would lie outside of `dir`, for example if `converterSubPath` gives the path `../file` for the key. Version 5 read, wrote, and deleted such files. If you need them, choose a `dir` that contains all files.

### `createFileCacheOptions`, `converterErrorToBuffer`, `createConverterErrorToGzip`

If you pass `cacheErrors: true` to `createFileCacheOptions`, the cache keeps the error that your function throws, and later calls of `getOrCreate` with the same input throw it too. These later calls now throw an `Error` with the same `name`, `message`, `stack`, `cause`, and other properties. In version 5 they threw a text, which began with the name and the message. If your code handles this text, for example by `typeof error === 'string'`, let it read `error.message` and the other properties instead. Do not check the class of the error there, for example by `instanceof HttpError`. Only an `AbortError`, a `TimeoutError`, a `WorkerError`, and an `AggregateError` keep their class. Any other error, also a `TypeError`, is a plain `Error` in the later calls. Check `error.name` or another property.

If a property of the error holds a bigint, or an object that refers to itself, the cache does not keep the error. It writes a warning, and the next call calls your function again. Version 5 kept such errors too. If your function must not be called again, remove such a property before you throw the error.

If you use one of the two converters without a cache, the bytes that its function `to` gives now hold JSON, and its function `from` gives the error. In version 5, the bytes held the text described above, and `from` gave this text. If you need the text, create it with `formatAny`:

```ts
const text = formatAny(error, {
  pretty: true,
  maxDepth: 10,
  maxItems: 50,
  maxStringLength: 1000,
})
```

### `createPagesElementsChangesTest`

In Firefox and WebKit, version 5 saved wrong styles of `::before` and `::after`. So if version 5 has written your `expectedResultFile`, the test can now report changes on a page that has not changed. Delete this file and run the test once, and it writes a new one.

### `createTestE2e`, `createTestE2eVariants`, `testPage`, `initPage`

A test now fails if a request of its page fails, that is, if the server answers with a status of 400 or above, such as 404, or if no answer comes. A request that the page itself cancels does not count. Version 5 did the same, but it missed many failed requests, so a test that passed with version 5 can fail now. For example, version 5 missed:

- a request to a server that is down
- a request that your test blocks with `route.abort()`
- a request of a frame
- a request of a page that the test has already left
- in WebKit, every failed request

The error of the test lists the failed requests. If one of them is no problem for your test, pass an `errorFilter` that returns `false` for it:

```ts
filters: {
  http: {
    errorFilter: ({ url }) => url.hostname !== 'analytics.example.com',
  },
}
```

If your `errorFilter` already looks at `error`, check it. When the request of the page itself fails, `error` is now only the status, such as `404`. In version 5 it was `404 Not Found`.

### `createTestE2e`, `createTestE2eVariants`, `testPage`, `initPage`, `subscribeJsErrors`

`filters.js.filter`, which is the option `filter` in `subscribeJsErrors`, gets another text for three kinds of errors. If your filter looks for one of the old texts, change it:

- An element cannot load its file, for example an image. The text is now `element error: <img src="/logo.png">`. In version 5 it was `window error: {"isTrusted":true}`.
- Nothing catches an error of a script. The text now starts with the name and the message of the error, for example `window error: TypeError: message`, and then comes the place in the code. In version 5 the place was missing, and in Chromium the text was `window error: Uncaught TypeError: message`.
- The page calls `console.error` or `console.warn`. The text now holds the arguments as Node.js prints them, for example `console.error: text { a: 1 }`. In version 5 there was an empty line between two arguments, and an object was written as JSON.

### `subscribeJsErrors`

`subscribeJsErrors` no longer writes the errors of the page to the console. If you need them there, write them in your `onError`.

If your `filter` or `onError` throws an error, this error is now an uncaught exception, which ends a Node.js process by default. In version 5, `onError` got the error of `filter`, and the error of `onError` was only written to the console. If one of your functions can throw, catch its error inside of it.
