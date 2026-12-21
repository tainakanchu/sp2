// Shared by the build and the release checks.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The published packages: [directory, package.json]. */
export function publicPackages() {
  const modules = join(root, "modules");
  return readdirSync(modules)
    .sort()
    .map((name) => join(modules, name))
    .filter((dir) => existsSync(join(dir, "package.json")))
    .map((dir) => [
      dir,
      JSON.parse(readFileSync(join(dir, "package.json"), "utf8")),
    ])
    .filter(([, pkg]) => !pkg.private);
}
