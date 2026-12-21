# ADR-0001: Maintain sp2 as a fork in the `@phenylene` scope, with phenylene's toolchain

- Status: Accepted
- Date: 2026-12-21

## Context

- sp2 (upstream: [phenyl/sp2](https://github.com/phenyl/sp2), last release 1.6.4) is a dependency of phenylene, whose sync engine applies sp2 operations to its state. phenylene needed changes in sp2 (a typed return of `update()` / `updateProp()`, declarations that compile without `skipLibCheck`) that are not released upstream.
- The upstream packages `sp2`, `@sp2/format`, `@sp2/updater` and `@sp2/retriever` belong to the upstream maintainers on npm. This repository cannot publish them.
- phenylene publishes its packages in the `@phenylene` npm scope and has moved to pnpm, TypeScript 7, Vitest, oxlint, Prettier 3, turbo and Changesets, with ES module and CommonJS output (its ADR-0006, ADR-0017, ADR-0018 and ADR-0019). sp2 still used Yarn 1, Lerna, TypeScript 4.3 (ES5 output), mocha with ts-node, and ESLint 7.

## Decision

### Packages

- This repository is a fork maintained separately from upstream. It publishes its own packages in the `@phenylene` scope and keeps upstream's four-package structure:

  | Upstream         | This fork                  | Directory           |
  | ---------------- | -------------------------- | ------------------- |
  | `sp2`            | `@phenylene/sp2`           | `modules/main`      |
  | `@sp2/format`    | `@phenylene/sp2-format`    | `modules/format`    |
  | `@sp2/updater`   | `@phenylene/sp2-updater`   | `modules/updater`   |
  | `@sp2/retriever` | `@phenylene/sp2-retriever` | `modules/retriever` |

- The directories keep their names. The packages depend on each other with `workspace:^`.
- The version continues from upstream's 1.6.4: the first release is 1.7.0, with the four packages in one Changesets `fixed` group. The rename is breaking for importers (new names), but the API is otherwise upstream's, so the release is a minor one; the changesets say so.
- `repository` (with `directory`), `homepage` and `bugs` point at `github.com/tainakanchu/sp2`. `license` and `author` are unchanged.
- Runtime output does not change with the names: the error message of the retriever for unimplemented operators still says `@sp2/retriever`.
- The READMEs say that this is a fork and that `sp2` / `@sp2/*` on npm come from the original project.

### Toolchain (aligned with phenylene)

- pnpm workspace (`packageManager` pnpm 12.29.0, `.node-version` 26.15.1 for development), turbo for the package tasks, Changesets instead of Lerna, with phenylene's release guard (`scripts/check-release.mjs`) and procedure (`docs/release.md`).
- TypeScript 7.0.2, ES2022 / node16. Each package has `tsconfig.build.json` (src → lib) and `tsconfig.json` (src and tests, for `type-check`).
- Vitest 5 for the tests (all mocha tests kept). The type tests (`*-types.test.ts`) are checked by `tsc` in `type-check`.
- oxlint with phenylene's rules (including `typescript/ban-ts-comment`: `@ts-expect-error` with a description), Prettier 3 (the formatting commit is in `.git-blame-ignore-revs`).
- GitHub Actions: lint and format, type-check with `check:dts` / `check:exports` / `check:pack`, tests on the development Node.js and on 22 (Vitest's floor), `check:exports` on Node.js 20 (the published floor), and the changeset check on pull requests.
- The published packages declare `engines.node: ">=20"`.

### No change in runtime behaviour

phenylene's sync engine relies on sp2's exact results, so the toolchain change must not change behaviour. TypeScript 7 cannot emit ES5, and some constructs behave differently when emitted natively:

- `{ [key]: value }` was an assignment in the ES5 output. With the key `"__proto__"` (an own key of an operation parsed from JSON) the native form replaces the prototype of the result where the ES5 build ignored it.
- Array spreads and array destructuring read their operand by index in the ES5 output (any array-like works); natively they need an iterable.

These sites are written out explicitly (`es5-semantics.ts` in format and updater, index reads in retriever's `$mod`), so the result does not depend on the compile target; tests pin the `"__proto__"` and array-like cases.

The differential check `test/differential/differential.mjs` (`pnpm check:differential`, run in CI on the development Node.js and on Node.js 20) compares the published sp2 1.6.4 (`sp2` and `@sp2/*` at exactly 1.6.4 are devDependencies of the workspace root) with both builds of this repository (CommonJS and ES modules). Its inputs are the calls recorded from the test suite (`fixtures.jsonl`) and generated operations, paths, find operations and values (including `"__proto__"`, `constructor`, holes, `-0`, `NaN`, class instances, array-likes and objects with a Date or RegExp prototype). It compares results or thrown errors, own keys and their order, prototypes, sharing with the inputs, and mutation of the inputs. The builds are identical to 1.6.4 on them (during the migration also with 30,000 generated cases on each of several seeds, on Node.js 20, 22 and 26). Without the explicit forms, the same check finds differences.

Template literals now use native string conversion instead of `+`; the interpolated values are strings and numbers, for which both are the same.

One difference is accepted: arrow functions are no longer compiled to ordinary functions. `update`, `updateProp` and the creators returned by `$op()` and `$bind()` have no `prototype` property, and `new update()` throws a TypeError, where 1.6.4 constructed an object. Nothing calls them with `new`, so they are left as they are; the changeset for Node.js 20 / ES2022 says so. (The differential check does not compare functions' `prototype` properties.)

### ES modules and CommonJS (phenylene's ADR-0018)

- `scripts/build-package.mjs` runs `tsc` twice: CommonJS into `lib/` (`main`, `types`, the `require` condition) and ES modules into `lib/esm/` (`module`, the `import` condition) with a `{"type":"module"}` package.json. Relative imports carry `.js`.
- `exports`: `.` with `import` / `require` / a last `default` (the CommonJS build), each with its own `types`; `./lib` with the same targets as `.` (in 1.6.4 `require("@sp2/format/lib")` loaded `lib/index.js` as a directory); `./lib/*` and `./lib/*.js` (CommonJS deep imports, as before); `./package.json`. `sideEffects: false`.
- `./lib/*` is a pattern, so it also reaches `lib/esm/*` and the internal modules (for example `lib/es5-semantics.js`). Those files are not public API; only the package root (and `./lib`, its alias) is.
- sp2 has no module-level state (only constant tables; no symbols, registries or exported classes; `instanceof` only on `Date` and `RegExp`), so every package ships a compiled ES module build and none needs phenylene's "single instance" entries. If both builds are loaded in one process, only code is duplicated; `check:exports` checks that operations and paths made by either build of `@phenylene/sp2-format` are applied the same by either build of `@phenylene/sp2-updater`.
- `fast-deep-equal` is CommonJS with `module.exports = fn`, so its default import is the same function in both builds.

## Consequences

- Users switch the package names (`sp2` → `@phenylene/sp2`, …). Mixing upstream `sp2` and `@phenylene/sp2` in one application loads two independent copies; values are plain objects, so they still work together.
- Deep imports other than `lib/*` no longer resolve (for example `sp2/index` of the former `sp2` package).
- The output is ES2022; bundles for older JavaScript runtimes need to transpile it.
- Publishing requires the npm org `phenylene` (`docs/release.md`).
