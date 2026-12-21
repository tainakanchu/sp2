---
"@phenylene/sp2": minor
"@phenylene/sp2-updater": minor
---

`update()` and `updateProp()` accept a return type argument for any operations: `update<State>(state, ...operations)` returns `State` where it returned `Object` (breaking operations such as `$unset` / `$rename`, and `GeneralUpdateOperation`s), so the result needs no cast. The type argument is an assertion scoped to the call; `obj` is still checked. Calls without type arguments resolve as before.
