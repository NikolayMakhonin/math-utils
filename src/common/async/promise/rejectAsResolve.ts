// A class instead of an object literal, because its then() lies in the prototype.
// The JIT compiler of WebKit in Safari 26.2 to 26.4 overlooks a then() that lies in the object itself.
// With an object literal, the compiled code fulfilled promises with that object instead of rejecting them
// see: https://github.com/WebKit/WebKit/commit/78c04ea7a1bc88f883951d5b5a1ad75dd4676e4e
class ThenableRejected implements PromiseLike<never> {
  readonly #reason: unknown

  constructor(reason: unknown) {
    this.#reason = reason
  }

  /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-non-null-assertion -- The promise that
     adopts this thenable calls its then with both of its resolving functions and ignores the result, while PromiseLike
     types then as returning a PromiseLike and onrejected as optional */
  then(_: unknown, reject?: null | ((reason: unknown) => unknown)): any {
    void reject!(this.#reason)
  }
  /* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-non-null-assertion */
}

// see: https://stackoverflow.com/questions/72727907/promise-reject-is-very-slow-on-node-js-18
// see: https://github.com/nodejs/node/issues/43655
/**
 * Like reject(reason) of a promise executor, but resolves the promise with a thenable that rejects,
 * to prevent the GC hang of Node.js on mass rejections;
 * fixed in Node.js >=20.15.0, browsers are not affected
 */
export function rejectAsResolve(
  resolve: (value: PromiseLike<never>) => void,
  reason?: unknown,
) {
  resolve(new ThenableRejected(reason))
}

// see: https://stackoverflow.com/questions/72727907/promise-reject-is-very-slow-on-node-js-18
// see: https://github.com/nodejs/node/issues/43655
/**
 * Like Promise.reject(reason), but resolves the promise with a thenable that rejects,
 * to prevent the GC hang of Node.js on mass rejections;
 * fixed in Node.js >=20.15.0, browsers are not affected
 */
export function promiseRejected(reason?: unknown): Promise<never> {
  return Promise.resolve(new ThenableRejected(reason))
}
