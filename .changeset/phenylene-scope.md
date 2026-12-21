---
"@phenylene/sp2": minor
"@phenylene/sp2-format": minor
"@phenylene/sp2-retriever": minor
"@phenylene/sp2-updater": minor
---

Publish this fork as its own packages in the `@phenylene` npm scope. This is a breaking change for importers: the package names change, the API is otherwise the same.

| 1.6.x (upstream)   | 1.7.0 (this fork)            |
| ------------------ | ---------------------------- |
| `sp2`              | `@phenylene/sp2`             |
| `@sp2/format`      | `@phenylene/sp2-format`      |
| `@sp2/updater`     | `@phenylene/sp2-updater`     |
| `@sp2/retriever`   | `@phenylene/sp2-retriever`   |

Replace the dependency and the imports, e.g. `import { update } from "sp2"` becomes `import { update } from "@phenylene/sp2"`. The four packages are versioned together. The upstream `sp2` / `@sp2/*` packages on npm are not published from this repository.
