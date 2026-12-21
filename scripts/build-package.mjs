// Builds the package in the current directory (each package's `build`
// script) into CommonJS and ES modules, as phenylene does (its ADR-0018):
//
// - lib/        CommonJS (`tsc -p tsconfig.build.json`), the `require`
//               condition, `main` and `types`.
// - lib/esm/    ES modules (`module: esnext`), the `import` condition and
//               `module`, with a `{"type":"module"}` package.json.
//
// sp2 has no module-level state (only constant tables), so both builds are
// compiled from src/ and may be loaded side by side.
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { root } from "./packages.mjs";

const tsc = join(root, "node_modules", ".bin", "tsc");
const pkgDir = process.cwd();
const esmDir = join(pkgDir, "lib", "esm");

function run(args) {
  const result = spawnSync(tsc, args, { cwd: pkgDir, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

rmSync(esmDir, { recursive: true, force: true });
run(["-p", "tsconfig.build.json"]);
run([
  "-p",
  "tsconfig.build.json",
  "--module",
  "esnext",
  "--moduleResolution",
  "bundler",
  "--outDir",
  relative(pkgDir, esmDir),
]);
mkdirSync(esmDir, { recursive: true });
writeFileSync(
  join(esmDir, "package.json"),
  `${JSON.stringify({ type: "module" }, null, 2)}\n`
);
