// Differential check (`pnpm check:differential`): runs the same inputs
// through the published sp2 1.6.4 (the upstream packages `sp2` and
// `@sp2/*`, exact devDependencies of the workspace root) and through this
// repository's builds (lib/ and lib/esm/ of the four packages; run
// `pnpm build` first), and compares what can be observed: the result or the
// thrown error, own keys and their order, prototypes, which parts of the
// result are the inputs themselves, and whether the inputs were mutated.
// Any difference fails (docs/adr/0001-fork-and-toolchain.md).
//
//   node test/differential/differential.mjs [--cases N] [--seed S]...
//
// The inputs are the calls recorded from the test suite (fixtures.jsonl,
// recorded with the 1.6.4-era tests through the packages' exports) and N
// generated cases per seed (default 2000, seeds 1 and 2).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const require = createRequire(import.meta.url);
const { decode } = require("./codec.cjs");

// --- frozen clock (for $currentDate) ------------------------------------
const FIXED = Date.UTC(2026, 0, 2, 3, 4, 5, 6);
const OrigDate = globalThis.Date;
class FixedDate extends OrigDate {
  constructor(...a) {
    if (a.length === 0) super(FIXED);
    else super(...a);
  }
  static now() {
    return FIXED;
  }
}
globalThis.Date = FixedDate;

// --- arguments --------------------------------------------------------------
let CASES = 2000;
const SEEDS = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--cases") CASES = Number(argv[++i]);
  else if (argv[i] === "--seed") SEEDS.push(Number(argv[++i]));
  else throw new Error(`unknown argument ${argv[i]}`);
}
if (SEEDS.length === 0) SEEDS.push(1, 2);

// --- the builds ---------------------------------------------------------------
const PACKAGES = {
  main: "main",
  format: "format",
  retriever: "retriever",
  updater: "updater",
};
const OLD_NAMES = {
  main: "sp2",
  format: "@sp2/format",
  retriever: "@sp2/retriever",
  updater: "@sp2/updater",
};
const rootRequire = createRequire(join(root, "package.json"));
const OLD = Object.fromEntries(
  Object.entries(OLD_NAMES).map(([k, name]) => {
    const version = rootRequire(`${name}/package.json`).version;
    if (version !== "1.6.4")
      throw new Error(`${name} is ${version}, expected 1.6.4`);
    return [k, rootRequire(name)];
  })
);
const NEW = { cjs: {}, esm: {} };
for (const [k, dir] of Object.entries(PACKAGES)) {
  const pkgDir = join(root, "modules", dir);
  const pkg = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
  const entry = pkg.exports["."];
  NEW.cjs[k] = createRequire(join(pkgDir, "package.json"))(
    join(pkgDir, entry.require.default)
  );
  NEW.esm[k] = {
    ...(await import(pathToFileURL(join(pkgDir, entry.import.default)))),
  };
}
const newNames = Object.keys(NEW);

// --- export names ---------------------------------------------------------
const problems = [];
for (const b of newNames) {
  for (const pkg of Object.keys(PACKAGES)) {
    const a = Object.keys(OLD[pkg])
      .filter((k) => k !== "__esModule")
      .sort();
    const n = Object.keys(NEW[b][pkg])
      .filter((k) => k !== "__esModule")
      .sort();
    if (a.join() !== n.join())
      problems.push(`${b} ${pkg}: export names differ: old [${a}] new [${n}]`);
  }
}

// --- PRNG -----------------------------------------------------------------
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rnd;
const int = (n) => Math.floor(rnd() * n);
const pick = (a) => a[int(a.length)];
const chance = (p) => rnd() < p;

// --- classes for $restore / updateAndRestore ------------------------------
class Name {
  constructor(p) {
    this.first = p && p.first;
    this.last = p && p.last;
  }
  full() {
    return `${this.first} ${this.last}`;
  }
}
class Person {
  constructor(p) {
    this.name = new Name(p && p.name);
    this.age = p && p.age;
    this.tags = p && p.tags;
  }
}
const classes = { Name, Person };

// --- generators (produce "specs": functions that build fresh inputs) ----
// A spec is a thunk so that old and new each get their own copy.
const KEYS = [
  "a",
  "b",
  "c",
  "x",
  "0",
  "1",
  "2",
  "__proto__",
  "constructor",
  "toString",
  "a.b",
  "length",
  "$set",
  "é",
  "😀",
];
const STRINGS = [
  "",
  "a",
  "b",
  "abc",
  "A",
  "😀x",
  "0",
  "1e3",
  "__proto__",
  "a.b",
  "[0]",
  "$set",
  "null",
];
function genPrimitive() {
  switch (int(10)) {
    case 0:
      return pick([
        0,
        -0,
        1,
        -1,
        2,
        3,
        0.5,
        1e21,
        NaN,
        Infinity,
        -Infinity,
        2 ** 31,
        7,
        10,
      ]);
    case 1:
      return int(20) - 5;
    case 2:
      return pick(STRINGS);
    case 3:
      return pick([true, false]);
    case 4:
      return null;
    case 5:
      return undefined;
    case 6:
      return int(5);
    case 7:
      return pick(["x", "y", "z"]);
    case 8:
      return pick([1, 2, 3]);
    default:
      return pick(["a", 1, 2, "b"]);
  }
}
function genValue(depth = 0) {
  const r = int(depth > 2 ? 3 : 10);
  const v = genPrimitive();
  if (r < 4) return () => v;
  switch (r) {
    case 4:
    case 5:
      return genArray(depth);
    case 6:
    case 7:
      return genObject(depth);
    case 8: {
      const t = pick([0, 1e12, -1, 1767225600000]);
      return pick([
        () => new Date(t),
        () => /a+b/gi,
        // Not a Date / RegExp, but with their prototype.
        () => Object.create(Date.prototype),
        () => Object.create(RegExp.prototype),
      ]);
    }
    default:
      return chance(0.5) ? genPerson() : () => v;
  }
}
function genArray(depth) {
  const n = int(5);
  const items = Array.from({ length: n }, () =>
    chance(0.1) ? "HOLE" : genValue(depth + 1)
  );
  return () => {
    const a = new Array(n);
    items.forEach((s, i) => {
      if (s !== "HOLE") a[i] = s();
    });
    return a;
  };
}
function genObject(depth) {
  const n = int(4);
  const entries = Array.from({ length: n }, () => [
    pick(KEYS),
    genValue(depth + 1),
  ]);
  const nullProto = chance(0.03);
  return () => {
    const o = nullProto ? Object.create(null) : {};
    for (const [k, s] of entries)
      Object.defineProperty(o, k, {
        value: s(),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    return o;
  };
}
function genPerson() {
  const first = pick(STRINGS),
    last = pick(STRINGS),
    age = int(100);
  const tags = chance(0.5) ? ["a", "b"] : undefined;
  return () =>
    new Person({ name: { first, last }, age, tags: tags && tags.slice() });
}
const SEGS = [
  "a",
  "b",
  "c",
  "x",
  "name",
  "first",
  "tags",
  "age",
  "0",
  "1",
  "__proto__",
  "constructor",
  "length",
  "toString",
];
function genPath() {
  const n = 1 + int(3);
  let p = pick(SEGS);
  for (let i = 1; i < n; i++)
    p += chance(0.3) ? `[${int(3)}]` : `.${pick(SEGS)}`;
  if (chance(0.03))
    p = pick(["", ".", "a..b", "a[", "[0]", "a[x]", "a.", "a[-1]"]);
  return p;
}
function obj(entries) {
  return () => {
    const o = {};
    for (const [k, s] of entries)
      Object.defineProperty(o, k, {
        value: s(),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    return o;
  };
}
const constant = (v) => () =>
  v && typeof v === "object" ? structuredClone(v) : v;
function operand(genVal) {
  const n = 1 + int(2);
  return obj(Array.from({ length: n }, () => [genPath(), genVal()]));
}
const num = () =>
  chance(0.85) ? constant(pick([1, 2, -1, 0, 0.5, 10, -0, 3])) : genValue(1);
function eachOf(depth = 1) {
  switch (int(8)) {
    case 0:
      return constant("ab😀");
    case 1:
      return () => ({ length: 2, 0: "p", 1: "q" });
    case 2:
      return genValue(depth);
    default:
      return genArray(depth);
  }
}
function genUpdateOperand(op) {
  switch (op) {
    case "$set":
    case "$min":
    case "$max":
      return operand(() => genValue(1));
    case "$inc":
    case "$mul":
      return operand(num);
    case "$addToSet":
      return operand(() =>
        chance(0.5) ? obj([["$each", eachOf()]]) : genValue(1)
      );
    case "$pop":
      return operand(() => constant(pick([1, -1, 0, 2])));
    case "$pull":
      return operand(() => (chance(0.5) ? genFind(1) : genValue(1)));
    case "$pullAll":
      return operand(() => (chance(0.8) ? genArray(1) : genValue(1)));
    case "$push":
      return operand(() => {
        if (chance(0.3)) return genValue(1);
        const e = [["$each", eachOf()]];
        if (chance(0.3)) e.push(["$position", constant(pick([0, 1, -1, 5]))]);
        if (chance(0.3)) e.push(["$slice", constant(pick([0, 1, -1, 3]))]);
        if (chance(0.3))
          e.push(["$sort", constant(pick([1, -1, { a: 1 }, { a: -1, b: 1 }]))]);
        return obj(e);
      });
    case "$currentDate":
      return operand(() =>
        constant(pick([true, { $type: "date" }, { $type: "timestamp" }, false]))
      );
    case "$bit":
      return operand(() =>
        obj([
          [pick(["and", "or", "xor", "nand"]), constant(pick([1, 5, 0, 255]))],
        ])
      );
    case "$unset":
      return operand(() => constant(""));
    case "$rename":
      return operand(() => constant(pick(SEGS)));
    case "$append":
      return operand(() => (chance(0.7) ? genObject(1) : genValue(1)));
    case "$restore":
      return operand(() =>
        chance(0.5) ? constant("") : constant(pick([Person, Name]))
      );
    default:
      return genValue(1);
  }
}
const OPS = [
  "$set",
  "$inc",
  "$min",
  "$max",
  "$mul",
  "$addToSet",
  "$pop",
  "$pull",
  "$pullAll",
  "$push",
  "$currentDate",
  "$bit",
  "$unset",
  "$rename",
  "$append",
  "$restore",
];
function genOperation() {
  if (chance(0.15)) return operand(() => genValue(1)); // set operand form
  const n = 1 + int(2);
  const entries = Array.from({ length: n }, () => {
    const op = chance(0.02) ? pick(["$foo", "__proto__", "a"]) : pick(OPS);
    return [op, genUpdateOperand(op)];
  });
  return obj(entries);
}
const QOPS = [
  "$eq",
  "$ne",
  "$gt",
  "$gte",
  "$lt",
  "$lte",
  "$in",
  "$nin",
  "$exists",
  "$type",
  "$mod",
  "$regex",
  "$size",
  "$all",
  "$elemMatch",
  "$not",
  "$text",
  "$where",
  "$foo",
];
function genCondition(depth) {
  if (chance(0.25)) return genValue(depth + 1);
  const n = 1 + int(2);
  return obj(
    Array.from({ length: n }, () => {
      const op = pick(QOPS);
      switch (op) {
        case "$in":
        case "$nin":
        case "$all":
          return [op, chance(0.85) ? genArray(depth + 1) : genValue(depth + 1)];
        case "$exists":
          return [op, constant(pick([true, false]))];
        case "$type":
          return [
            op,
            constant(
              pick([
                "string",
                "number",
                "object",
                "array",
                "date",
                "regex",
                "bool",
                "null",
                2,
                1,
                3,
                4,
              ])
            ),
          ];
        case "$mod":
          return [
            op,
            pick([
              constant([2, 0]),
              constant([3, 1]),
              () => ({ 0: 2, 1: 1 }),
              constant("21"),
            ]),
          ];
        case "$regex":
          return [op, constant(pick(["a", "^b", /a/i, "x$"]))];
        case "$size":
          return [op, constant(int(4))];
        case "$elemMatch":
          return [op, depth < 2 ? genFind(depth + 1) : genValue(2)];
        case "$not":
          return [op, depth < 2 ? genCondition(depth + 1) : genValue(2)];
        default:
          return [op, genValue(depth + 1)];
      }
    }).concat(chance(0.1) ? [["$options", constant("i")]] : [])
  );
}
function genFind(depth = 0) {
  if (depth < 2 && chance(0.25)) {
    const op = pick(["$and", "$or", "$nor"]);
    const n = int(3);
    return obj([
      [
        op,
        (() => {
          const xs = Array.from({ length: n }, () => genFind(depth + 1));
          return () => xs.map((x) => x());
        })(),
      ],
    ]);
  }
  const n = 1 + int(2);
  return obj(Array.from({ length: n }, () => [genPath(), genCondition(depth)]));
}
function genTarget() {
  return chance(0.2) ? genPerson() : chance(0.9) ? genObject(0) : genValue(0);
}
function listOf(g, n) {
  const xs = Array.from({ length: n }, g);
  return () => xs.map((x) => x());
}
// Each case: [pkg, fn, argsThunk, post?]  (post transforms the result)
function genCase() {
  const r = int(100);
  if (r < 30)
    return [
      "updater",
      "update",
      listOf(() => null, 0),
      null,
      [genTarget(), ...Array.from({ length: 1 + int(3) }, genOperation)],
    ];
  if (r < 36)
    return [
      "updater",
      "updateAndRestore",
      null,
      null,
      [genPerson(), genOperation()],
    ];
  if (r < 42)
    return [
      "updater",
      "updateProp",
      null,
      null,
      [genTarget(), constant(genPath()), genOperation()],
    ];
  if (r < 45)
    return [
      "updater",
      "updatePropAndRestore",
      null,
      null,
      [
        genPerson(),
        constant(pick(["name", "tags", "age", genPath()])),
        genOperation(),
      ],
    ];
  if (r < 58)
    return [
      "retriever",
      "retrieve",
      null,
      null,
      [listOf(() => genTarget(), 1 + int(4)), genFind()],
    ];
  if (r < 63)
    return [
      "retriever",
      "checkCondition",
      null,
      null,
      [genValue(0), genCondition(0)],
    ];
  if (r < 67)
    return [
      "format",
      "mergeUpdateOperations",
      null,
      null,
      Array.from({ length: 1 + int(3) }, () =>
        chance(0.3)
          ? obj([["$set", obj([["k", genCondition(0)]])]])
          : genOperation()
      ),
    ];
  if (r < 70)
    return ["format", "normalizeUpdateOperation", null, null, [genOperation()]];
  if (r < 72)
    return ["format", "toMongoUpdateOperation", null, null, [genOperation()]];
  if (r < 74)
    return ["format", "validateUpdateOperation", null, null, [genOperation()]];
  if (r < 76)
    return [
      "format",
      "retargetOperation",
      null,
      null,
      [constant(genPath()), genOperation()],
    ];
  if (r < 77)
    return [
      "format",
      "retargetAndRestore",
      null,
      null,
      [constant(genPath()), genOperation()],
    ];
  if (r < 79)
    return ["format", "toMongoFindOperation", null, null, [genFind()]];
  if (r < 81) return ["format", "findOperationToJSON", null, null, [genFind()]];
  if (r < 82)
    return ["format", "queryConditionToJSON", null, null, [genCondition(0)]];
  if (r < 84)
    return ["format", "normalizeQueryCondition", null, null, [genCondition(0)]];
  if (r < 85)
    return [
      "format",
      "convertToDotNotationString",
      null,
      null,
      [constant(genPath())],
    ];
  if (r < 86)
    return ["format", "parseDocumentPath", null, null, [constant(genPath())]];
  if (r < 87)
    return [
      "format",
      "createDocumentPath",
      null,
      null,
      Array.from({ length: int(4) }, () =>
        constant(chance(0.5) ? pick(SEGS) : int(3))
      ),
    ];
  if (r < 89)
    return [
      "format",
      "getNestedValue",
      null,
      null,
      [
        genTarget(),
        constant(genPath()),
        constant(pick([undefined, true, false])),
      ],
    ];
  if (r < 90)
    return [
      "format",
      "hasOwnNestedProperty",
      null,
      null,
      [genTarget(), constant(genPath())],
    ];
  if (r < 91)
    return [
      "format",
      "sortByNotation",
      null,
      null,
      [
        listOf(() => genObject(1), 1 + int(4)),
        constant(pick([1, -1, { a: 1 }, { a: -1, b: 1 }, { "a.b": 1 }])),
      ],
    ];
  if (r < 92)
    return [
      "format",
      "createUpdateOperation",
      null,
      null,
      [
        constant(pick(OPS)),
        ...(chance(0.5)
          ? [constant(genPath()), genValue(1)]
          : Array.from({ length: 1 + int(2) }, () => {
              const p = genPath(),
                v = genValue(1);
              return () => [p, v()];
            })),
      ],
    ];
  if (r < 94)
    return ["format", "visitUpdateOperation", null, "visit", [genOperation()]];
  if (r < 95)
    return ["format", "visitFindOperation", null, "visitFind", [genFind()]];
  if (r < 96)
    return [
      "format",
      "$op",
      null,
      "op",
      [constant(pick(OPS)), constant(genPath()), genValue(1)],
    ];
  if (r < 97)
    return [
      "format",
      "$path",
      null,
      "path",
      Array.from({ length: int(4) }, () =>
        constant(chance(0.5) ? pick(SEGS) : int(3))
      ),
    ];
  if (r < 98)
    return [
      "format",
      "reduceUpdateOperation",
      null,
      "reduce",
      [genOperation()],
    ];
  return ["generic", null, null, null, null];
}

// --- describing results ---------------------------------------------------
function inputMap(args) {
  const m = new Map();
  const walk = (v, p, seen) => {
    if (
      v === null ||
      (typeof v !== "object" && typeof v !== "function") ||
      seen.has(v)
    )
      return;
    if (!m.has(v)) m.set(v, p);
    seen.add(v);
    for (const k of Reflect.ownKeys(v)) {
      const d = Object.getOwnPropertyDescriptor(v, k);
      if (d && "value" in d) walk(d.value, `${p}.${String(k)}`, seen);
    }
    seen.delete(v);
  };
  args.forEach((a, i) => walk(a, `arg${i}`, new Set()));
  return m;
}
const STD = new Map([
  [Object.prototype, "Object"],
  [Array.prototype, "Array"],
  [Function.prototype, "Function"],
  [OrigDate.prototype, "Date"],
  [FixedDate.prototype, "FixedDate"],
  [RegExp.prototype, "RegExp"],
  [Person.prototype, "Person"],
  [Name.prototype, "Name"],
  [Error.prototype, "Error"],
]);
const reSource = Object.getOwnPropertyDescriptor(
  RegExp.prototype,
  "source"
).get;
const reFlags = Object.getOwnPropertyDescriptor(RegExp.prototype, "flags").get;
function describe(v, refs, stack = []) {
  if (v === undefined) return "undef";
  if (typeof v === "number")
    return Object.is(v, -0) ? "-0" : Number.isNaN(v) ? "NaN" : v;
  if (typeof v === "bigint" || typeof v === "symbol")
    return `${typeof v}:${String(v)}`;
  if (v === null || (typeof v !== "object" && typeof v !== "function"))
    return v;
  if (refs && refs.has(v)) return { ref: refs.get(v) };
  if (stack.includes(v)) return { cycle: stack.indexOf(v) };
  if (STD.has(v)) return { std: STD.get(v) };
  stack = [...stack, v];
  const out = {};
  if (typeof v === "function") out.fn = `${v.name}/${v.length}`;
  const proto = Object.getPrototypeOf(v);
  out.proto = proto === null ? null : describe(proto, refs, stack);
  // Brand checks: an object may have Date.prototype or RegExp.prototype as
  // its prototype without being a Date or a RegExp.
  try {
    out.time = OrigDate.prototype.getTime.call(v);
  } catch {
    // not a Date
  }
  try {
    // The `source` getter throws for anything but a RegExp (and returns
    // "(?:)" for RegExp.prototype); unlike exec() it changes nothing.
    out.re = `/${reSource.call(v)}/${reFlags.call(v)}`;
  } catch {
    // not a RegExp
  }
  if (Array.isArray(v)) out.len = v.length;
  out.keys = Reflect.ownKeys(v)
    .filter(
      (k) =>
        !(
          typeof v === "function" &&
          ["length", "name", "prototype", "arguments", "caller"].includes(k)
        )
    )
    // Error stacks name the files (old and new paths differ); an own data
    // property before V8 12, an accessor after.
    .filter((k) => !(v instanceof Error && k === "stack"))
    .map((k) => {
      const d = Object.getOwnPropertyDescriptor(v, k);
      const flags = `${d.enumerable ? "e" : ""}${d.writable ? "w" : ""}${d.configurable ? "c" : ""}`;
      return [
        String(k),
        flags,
        "value" in d ? describe(d.value, refs, stack) : "accessor",
      ];
    });
  return out;
}

// --- running ----------------------------------------------------------------
const Q = (s) => JSON.stringify(s);
function protoSnapshot() {
  return Q(
    [Object.prototype, Array.prototype, Function.prototype].map((p) =>
      Reflect.ownKeys(p).map(String)
    )
  );
}
const protoBefore = protoSnapshot();
function call(lib, c) {
  const [pkg, fn, , post, argSpecs] = c;
  const args = argSpecs.map((s) => s());
  const before = Q(describe(args, null));
  const refs = inputMap(args);
  let result;
  try {
    let f = lib[pkg][fn];
    if (typeof f !== "function") return { missing: `${pkg}.${fn}` };
    let r;
    switch (post) {
      case "visit": {
        const log = [];
        r = f(args[0], {
          operation: (operand, op) => (
            log.push(["op", op, describe(operand, refs)]),
            operand
          ),
          $set: (operand) => (
            log.push(["$set", describe(operand, refs)]),
            operand
          ),
          $push: (operand) => (
            log.push(["$push", describe(operand, refs)]),
            operand
          ),
        });
        r = [r, log];
        break;
      }
      case "visitFind": {
        const log = [];
        r = f(args[0], {
          simpleFindOperation: (s) => (log.push(describe(s, refs)), s),
          queryCondition: (q, p) => (log.push([p, describe(q, refs)]), q),
        });
        r = [r, log];
        break;
      }
      case "op": {
        const creators = f();
        r = creators[args[0]](args[1], args[2]);
        break;
      }
      case "path": {
        r = f()(...args);
        break;
      }
      case "reduce": {
        const log = [];
        r = f(
          args[0],
          (acc, op, operand) => (
            log.push([op, describe(operand, refs)]),
            acc + 1
          ),
          0
        );
        r = [r, log];
        break;
      }
      default:
        r = f(...args);
    }
    result = { ok: describe(r, refs) };
  } catch (e) {
    result = {
      threw: e && e.constructor && e.constructor.name,
      message: e && e.message,
    };
  }
  const after = Q(describe(args, null));
  if (after !== before) result.mutated = after;
  return result;
}

// Generic fuzzing: every exported function with random arguments.
function genericCase() {
  const pkg = pick(["format", "retriever", "updater", "main"]);
  const names = Object.keys(OLD[pkg])
    .filter((k) => typeof OLD[pkg][k] === "function" && !/^[A-Z]/.test(k))
    .sort();
  const fn = pick(names);
  const n = int(4);
  const argSpecs = Array.from({ length: n }, () =>
    chance(0.3)
      ? genOperation()
      : chance(0.2)
        ? genFind()
        : chance(0.2)
          ? constant(genPath())
          : genValue(0)
  );
  return [pkg, fn, null, null, argSpecs];
}

const stats = {
  cases: 0,
  compared: 0,
  threw: 0,
  mutated: 0,
  missing: 0,
  fixtures: 0,
  fixturesSkipped: 0,
  byFn: {},
};
const diffs = [];
function check(c, label) {
  const old = call(OLD, c);
  if (old.missing) {
    stats.missing++;
    return;
  }
  if (protoSnapshot() !== protoBefore)
    throw new Error(`prototype changed by ${label} ${c[0]}.${c[1]}`);
  for (const b of newNames) {
    const neu = call(NEW[b], c);
    stats.compared++;
    if (Q(old) !== Q(neu))
      diffs.push({ build: b, label, fn: `${c[0]}.${c[1]}`, old, neu });
  }
  stats.cases++;
  if (old.threw) stats.threw++;
  if (old.mutated) stats.mutated++;
  const k = `${c[0]}.${c[1]}`;
  stats.byFn[k] = (stats.byFn[k] ?? 0) + 1;
}

// 1. Fixtures recorded from the test suite.
for (const line of readFileSync(join(here, "fixtures.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean)) {
  const { pkg, fn, args } = JSON.parse(line);
  if (typeof OLD[pkg][fn] !== "function") {
    stats.fixturesSkipped++;
    continue;
  }
  stats.fixtures++;
  check(
    [pkg, fn, null, null, decode(args).map((_, i) => () => decode(args)[i])],
    "fixture"
  );
}
// 2. Generated cases.
for (const seed of SEEDS) {
  rnd = mulberry32(seed);
  for (let i = 0; i < CASES; i++) {
    let c = genCase();
    if (c[0] === "generic") c = genericCase();
    check(c, `seed ${seed} case ${i}`);
  }
}

const { byFn, ...summary } = stats;
console.log(
  `check:differential: ${summary.cases} cases (${summary.fixtures} recorded, ${CASES} generated x seeds ${SEEDS.join(", ")}), ` +
    `${summary.compared} comparisons against ${newNames.join(" and ")}, ${summary.threw} throwing, ${diffs.length} differences ` +
    `(Node.js ${process.versions.node})`
);
for (const p of problems) console.error(`check:differential: ${p}`);
for (const d of diffs.slice(0, 5))
  console.error(JSON.stringify(d).slice(0, 2000));
process.exit(diffs.length || problems.length ? 1 : 0);
