/**
 * Helpers that reproduce what the original build (TypeScript `target: es5`)
 * did at runtime, so that the result does not depend on the compile target.
 * Not exported from the package.
 *
 * - A computed key in an object literal (`{ [key]: value }`) was emitted as
 *   an assignment (`_a = {}, _a[key] = value`). Natively it defines an own
 *   property, which differs for the key `"__proto__"`: the assignment sets
 *   the prototype of the new object (and `Object.assign()` does not copy
 *   it), while an own `"__proto__"` property is then assigned by
 *   `Object.assign()` and replaces the prototype of the result.
 *   `{ [key]: value, ...rest }` was emitted as
 *   `Object.assign({ [key]: value } (as above), rest)`.
 * - An array spread (`[...a]`, `f(...a)`) was emitted as an index loop over
 *   `a.length` (`__spreadArray`), which accepts any array-like value and
 *   reads strings by UTF-16 code unit, where the native spread requires an
 *   iterable.
 */

/** `{ [key]: value }` as emitted for ES5: an assignment to a new object. */
export function objectWith(key: PropertyKey, value: unknown): any {
  const obj: any = {};
  obj[key] = value;
  return obj;
}

/** Appends `from` to `to` by index, as ES5's `__spreadArray(to, from)`. */
export function appendArrayLike<T>(to: T[], from: ArrayLike<T>): T[] {
  for (let i = 0, il = from.length, j = to.length; i < il; i++, j++) {
    to[j] = from[i];
  }
  return to;
}
