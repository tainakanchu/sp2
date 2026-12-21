/**
 * Compile-time tests of the types inferred by update() and its family.
 * They are checked by tsc (`pnpm type-check`; tsconfig.json includes test/):
 * a regression fails the type check with a TypeScript error. Vitest, which
 * strips the types, only runs the few runtime assertions.
 */
import { describe, it } from "vitest";
import {
  GeneralUpdateOperation,
  NonBreakingUpdateOperation,
  UpdateOperationOrSetOperand,
} from "@phenylene/sp2-format";
import {
  update,
  updateAndRestore,
  updateProp,
  updatePropAndRestore,
} from "../src/updater";

import assert from "assert";
import { Person } from "./classes";

// `true` only when X and Y are identical (`Object`, `object` and `{}` are distinguished).
type Equal<X, Y> =
  (<V>() => V extends X ? 1 : 2) extends <V>() => V extends Y ? 1 : 2
    ? true
    : false;

function expectType<T extends true>(_?: T): void {}

type MongoUser = { _id: string; name: { first: string; last: string } };
type User = { id: string; name: { first: string; last: string }; age: number };

function call<A extends any[], R>(fn: (...args: A) => R, ...args: A): R {
  return fn(...args);
}

describe("Types of update()", () => {
  const user: User = {
    id: "u1",
    name: { first: "Shin", last: "Doe" },
    age: 32,
  };
  const setOperation = { $set: { "name.first": "John" } };
  const nonBreakingOperation: NonBreakingUpdateOperation = {
    $inc: { age: 1 },
  };
  const renameOperation = { $rename: { id: "_id" } };
  const generalOperation: GeneralUpdateOperation = {
    $set: { "name.first": "John" },
  };
  const generalOperations: GeneralUpdateOperation[] = [generalOperation];
  const anyOperations: UpdateOperationOrSetOperand[] = [{ age: 33 }];

  it("returns the type of obj with non-breaking operations", () => {
    const r1 = update(user, setOperation);
    expectType<Equal<typeof r1, User>>();
    const r2 = update(user, nonBreakingOperation, { age: 33 });
    expectType<Equal<typeof r2, User>>();
    const r3 = update(user);
    expectType<Equal<typeof r3, User>>();
    const r4 = update(user, { $restore: { name: "" } });
    expectType<Equal<typeof r4, User>>();
    assert.strictEqual(r1.name.first, "John");
  });

  it("returns Object with breaking or general operations without type arguments", () => {
    const r1 = update(user, renameOperation);
    expectType<Equal<typeof r1, Object>>();
    const r2 = update(user, generalOperation);
    expectType<Equal<typeof r2, Object>>();
    const r3 = update(user, ...generalOperations);
    expectType<Equal<typeof r3, Object>>();
    const r4 = update(user, ...anyOperations);
    expectType<Equal<typeof r4, Object>>();
    const r5 = update(user, setOperation, { $unset: { age: "" } });
    expectType<Equal<typeof r5, Object>>();
    assert.deepStrictEqual(r1, { _id: "u1", name: user.name, age: 32 });
  });

  it("does not infer the return type from the context", () => {
    // @ts-expect-error Object is not assignable to User.
    const r1: User = update(user, generalOperation);
    // @ts-expect-error Object is not assignable to User.
    const r2: User = update(user, renameOperation);
    // @ts-expect-error Object is not assignable to User.
    const r3: User = updateProp(user, "name", { $unset: { last: "" } });
    assert(r1 && r2 && r3);
  });

  it("returns the type argument with non-breaking operations", () => {
    const r1 = update<User>(user, setOperation);
    expectType<Equal<typeof r1, User>>();
    const r2 = update<{ id: string }, User>(user, setOperation);
    expectType<Equal<typeof r2, { id: string }>>();
    // @ts-expect-error obj must be assignable to the type argument.
    update<User>({ id: "u1" }, setOperation);
  });

  it("returns the type argument with breaking or general operations", () => {
    const r1 = update<User>(user, generalOperation);
    expectType<Equal<typeof r1, User>>();
    const r2 = update<User>(user, ...generalOperations);
    expectType<Equal<typeof r2, User>>();
    const r3 = update<User>(user, setOperation, ...anyOperations);
    expectType<Equal<typeof r3, User>>();
    const r4 = update<MongoUser, User>(user, renameOperation);
    expectType<Equal<typeof r4, MongoUser>>();
    // @ts-expect-error obj must be assignable to the type argument.
    update<MongoUser>(user, renameOperation);
    // @ts-expect-error obj must be assignable to the second type argument.
    update<MongoUser, MongoUser>(user, generalOperation);
    assert.deepStrictEqual(r4, { _id: "u1", name: user.name, age: 32 });
  });

  it("keeps the signature seen by type operators and higher-order functions", () => {
    expectType<Equal<ReturnType<typeof update>, Object>>();
    expectType<Equal<Parameters<typeof update>[0], Object>>();
    expectType<
      Equal<
        Parameters<typeof update>,
        [obj: Object, ...uOps: UpdateOperationOrSetOperand[]]
      >
    >();
    const r1 = call(update, user, generalOperation);
    expectType<Equal<typeof r1, Object>>();
    const fn: (obj: User, op: GeneralUpdateOperation) => Object = update;
    expectType<Equal<ReturnType<typeof fn>, Object>>();
  });
});

// When update/updateProp themselves are assigned to a function type (or passed
// as a callback), any of their signatures can match, so the generic ones accept
// any return type. These tests document that behaviour.
// (This repository compiles with `strictFunctionTypes: false`; with it enabled,
// the signatures with `UpdateOperationOrSetOperand`s are what make the
// assignments of breaking or general operations below compile.)
describe("Types of update() and updateProp() assigned to function types", () => {
  type UpdateUser<R, OP> = (obj: User, ...ops: OP[]) => R;
  type UpdateUserProp<R> = (
    obj: User,
    docPath: string,
    op: GeneralUpdateOperation
  ) => R;
  function applyWith<R>(
    fn: (obj: User, op: GeneralUpdateOperation) => R,
    obj: User,
    op: GeneralUpdateOperation
  ): R {
    return fn(obj, op);
  }

  it("accepts any return type for any operations", () => {
    expectType<
      Equal<
        typeof update extends UpdateUser<number, GeneralUpdateOperation>
          ? true
          : false,
        true
      >
    >();
    expectType<
      Equal<
        typeof update extends UpdateUser<MongoUser, NonBreakingUpdateOperation>
          ? true
          : false,
        true
      >
    >();
    expectType<
      Equal<
        typeof updateProp extends UpdateUserProp<number> ? true : false,
        true
      >
    >();
    const f: UpdateUser<MongoUser, GeneralUpdateOperation> = update;
    const g: UpdateUserProp<MongoUser> = updateProp;
    const user: User = {
      id: "u1",
      name: { first: "Shin", last: "Doe" },
      age: 32,
    };
    const r1 = applyWith<MongoUser>(update, user, { $rename: { id: "_id" } });
    expectType<Equal<typeof r1, MongoUser>>();
    assert.deepStrictEqual(r1, { _id: "u1", name: user.name, age: 32 });
    assert.strictEqual(typeof f, "function");
    assert.strictEqual(typeof g, "function");
  });
});

describe("Types of updateProp()", () => {
  const user: User = {
    id: "u1",
    name: { first: "Shin", last: "Doe" },
    age: 32,
  };
  const generalOperation: GeneralUpdateOperation = { $set: { first: "John" } };

  it("returns the type of obj with a non-breaking operation", () => {
    const r1 = updateProp(user, "name", { $set: { first: "John" } });
    expectType<Equal<typeof r1, User>>();
    const r2 = updateProp<User>(user, "name", { first: "John" });
    expectType<Equal<typeof r2, User>>();
    const r3 = updateProp<{ id: string }, User>(user, "name", { first: "J" });
    expectType<Equal<typeof r3, { id: string }>>();
    assert.strictEqual(r1.name.first, "John");
  });

  it("returns Object with a breaking or general operation without type arguments", () => {
    const r1 = updateProp(user, "name", { $rename: { first: "given" } });
    expectType<Equal<typeof r1, Object>>();
    const r2 = updateProp(user, "name", generalOperation);
    expectType<Equal<typeof r2, Object>>();
  });

  it("returns the type argument with a breaking or general operation", () => {
    const r1 = updateProp<User>(user, "name", generalOperation);
    expectType<Equal<typeof r1, User>>();
    const r2 = updateProp<{ id: string }, User>(user, "name", {
      $unset: { last: "" },
    });
    expectType<Equal<typeof r2, { id: string }>>();
    // @ts-expect-error obj must be assignable to the type argument.
    updateProp<{ id: number }>(user, "name", generalOperation);
  });

  it("keeps the signature seen by type operators", () => {
    expectType<Equal<ReturnType<typeof updateProp>, Object>>();
    expectType<Equal<Parameters<typeof updateProp>[0], Object>>();
  });
});

describe("Types of updateAndRestore() and updatePropAndRestore()", () => {
  const person = new Person({
    name: { first: "Shin", last: "Suzuki" },
    birthday: "1985-01-01",
  });

  it("returns the type of obj", () => {
    const r1 = updateAndRestore(person, { $set: { "name.first": "John" } });
    expectType<Equal<typeof r1, Person>>();
    const r2 = updateAndRestore(person, { $unset: { birthday: "" } });
    expectType<Equal<typeof r2, Person>>();
    const r3 = updatePropAndRestore(person, "name", { first: "John" });
    expectType<Equal<typeof r3, Person>>();
    assert(r1 instanceof Person);
  });
});
