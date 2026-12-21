---
"@phenylene/sp2": minor
"@phenylene/sp2-format": minor
"@phenylene/sp2-retriever": minor
"@phenylene/sp2-updater": minor
---

Ship ES modules next to CommonJS, with `exports`. `import` loads `lib/esm/` (ES modules) and `require` loads `lib/` (CommonJS, as before); each has its own declarations, and `module` points to the ES module build. The packages have `sideEffects: false`.

Deep imports change: only the package root, `<package>/lib` (the same as the root: CommonJS for `require`, ES modules for `import`), `<package>/lib/*` (the CommonJS files, as before) and `<package>/package.json` resolve. Other paths, such as `sp2/index` of the former `sp2` package (now `@phenylene/sp2/lib/index`), no longer do. The files reachable through `<package>/lib/*`, including `lib/esm/*` and internal modules, are not public API. The packages hold no module-level state, so loading both builds in one process only duplicates code.
