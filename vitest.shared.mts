import { defineProject } from "vitest/config";

/**
 * Settings shared by every module's vitest.config.mts.
 *
 * - Test files are transformed by Vite (no TypeScript compiler involved).
 *   Type checking of the sources and tests, the type tests
 *   (`*-types.test.ts`) included, stays with `tsc` (`type-check` script).
 * - Workspace dependencies (@sp2/*) resolve through node_modules symlinks to
 *   their built output in `modules/<name>/lib`; `pnpm build` first. They are
 *   externalized so Node loads them as-is instead of being re-transformed
 *   by Vite.
 * - Tests import describe/it/... from "vitest" explicitly (no globals).
 */
export default defineProject({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/lib/**"],
    server: {
      deps: {
        external: [/\/modules\/[^/]+\/lib\//],
      },
    },
  },
});
