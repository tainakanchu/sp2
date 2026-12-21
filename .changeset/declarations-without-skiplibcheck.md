---
"@phenylene/sp2-format": patch
---

The declarations compile without `skipLibCheck`: `BoundDocumentPathOfDepth1` to `BoundDocumentPathOfDepth8` no longer constrain `T extends Object`, which made a strict consumer without `skipLibCheck` (TypeScript 4.8 or later) get TS2344 errors from the published `.d.ts`. The constraint is only dropped, so existing code keeps compiling.
