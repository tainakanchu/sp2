import { describe, it } from "vitest";
import assert from "assert";
import { createUpdateOperation } from "../../src/updating/create-update-operation";

describe("createUpdateOperation", () => {
  it("returns UpdateOperation", () => {
    const operation = createUpdateOperation("$set", "foo.bar[1].name", "John");
    assert.deepStrictEqual(operation, {
      $set: {
        "foo.bar[1].name": "John",
      },
    });
  });
  it("returns UpdateOperation with multiple documentPath", () => {
    const operation = createUpdateOperation(
      "$set",
      ["foo.bar[1].name", "John"],
      ["foo.bar[1].age", 32]
    );
    assert.deepStrictEqual(operation, {
      $set: {
        "foo.bar[1].name": "John",
        "foo.bar[1].age": 32,
      },
    });
  });

  // Pins the behaviour of the original ES5 build, where `{ [key]: value }`
  // is an assignment (src/common/es5-semantics.ts).
  it("assigns the document path __proto__ instead of defining it", () => {
    const value = { x: 1 };
    const operation: any = createUpdateOperation("$set", "__proto__", value);
    assert.deepStrictEqual(Object.keys(operation.$set), []);
    assert.strictEqual(Object.getPrototypeOf(operation.$set), value);
  });
});
