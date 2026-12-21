/**
 * Compile-time tests of the types inferred by retrieve() and checkCondition().
 * They are checked by tsc (`pnpm type-check`; tsconfig.json includes test/):
 * a regression fails the type check with a TypeScript error. Vitest, which
 * strips the types, only runs the few runtime assertions.
 */
import { describe, it } from "vitest";
import { checkCondition, retrieve } from "../src/retriever";

import assert from "assert";

// `true` only when X and Y are identical (`Object`, `object` and `{}` are distinguished).
type Equal<X, Y> =
  (<V>() => V extends X ? 1 : 2) extends <V>() => V extends Y ? 1 : 2
    ? true
    : false;

function expectType<T extends true>(_?: T): void {}

type Item = { item: string; nested: { id: number } };

describe("Types of retrieve()", () => {
  const items: Item[] = [{ item: "journal", nested: { id: 1 } }];

  it("returns an array of the element type of values", () => {
    const r1 = retrieve(items, { "nested.id": 1 });
    expectType<Equal<typeof r1, Item[]>>();
    const r2 = retrieve<Item>(items, { $or: [{ item: "journal" }] });
    expectType<Equal<typeof r2, Item[]>>();
    assert.strictEqual(r1.length, 1);
  });

  it("returns boolean from checkCondition()", () => {
    const r1 = checkCondition(1, { $eq: 1 });
    expectType<Equal<typeof r1, boolean>>();
    expectType<Equal<ReturnType<typeof retrieve>, Object[]>>();
  });
});
