---
"@phenylene/sp2": minor
"@phenylene/sp2-format": minor
"@phenylene/sp2-retriever": minor
"@phenylene/sp2-updater": minor
---

Require Node.js 20 or later (`engines.node: ">=20"`). The code is compiled for ES2022 instead of ES5; bundles for older JavaScript runtimes need to transpile it.

Runtime behaviour is unchanged, with one exception: functions written as arrow functions are now real arrow functions. `update`, `updateProp` and the operation creators returned by `$op()` and `$bind()` (`$set`, `$inc`, …) have no `prototype` property, and calling them with `new` throws a TypeError (in 1.6.x the ES5 output made them ordinary functions). Calling them normally is unaffected.
