// Loads every entry point of every published package with `require()` and
// with `import()` in Node.js, from the built lib/ (run `pnpm build` first;
// `pnpm check:exports` does), and checks:
//
// - `require` resolves to the CommonJS build (lib/) and `import` to the ES
//   module build (lib/esm/), and `main` / `module` name the same files;
// - both have the same export names, and each export the same kind;
// - `./lib` loads the same builds as the root, and the `./lib/*` deep
//   imports load the CommonJS build;
// - lib/esm has no relative import without a file extension;
// - spot checks of behaviour give the same results in both builds;
// - values made by one build of a package are understood by the other
//   build of its dependents (an application may load both copies).
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { publicPackages, root } from "./packages.mjs";

/** Spot checks run in both builds: their results must be equal. */
const operation = `{ $set: { "a.b": 1 }, $push: { c: { $each: [2, 3], $position: 0 } }, $inc: { n: 2 } }`;
const behaviour = {
  "@phenylene/sp2-format": `(m) => [m.normalizeUpdateOperation(${operation}), m.mergeUpdateOperations({ $set: { x: 1 } }, ${operation}), m.toMongoFindOperation({ $and: [{ a: { $eq: 1 } }] }), m.parseDocumentPath("a.b[1].c"), m.$op().$set("a", 1)]`,
  "@phenylene/sp2-retriever": `(m) => m.retrieve([{ a: 1 }, { a: 2 }, { a: [3] }], { $or: [{ a: { $gt: 1 } }, { a: 3 }] })`,
  "@phenylene/sp2-updater": `(m) => [m.update({ a: { b: 0 }, c: [1], n: 1 }, ${operation}), m.updateProp({ p: { q: 1 } }, "p", { $set: { q: 2 } })]`,
  "@phenylene/sp2": `(m) => [m.update({ c: [1], n: 1 }, ${operation}), m.retrieve([{ a: 1 }], { a: 1 })]`,
};

/**
 * Cross-copy checks, run once per package: \`(load) => boolean[]\` where
 * \`load(spec, "import" | "require")\` loads from the package directory.
 * Every result must be true.
 */
const crossCopy = {
  "@phenylene/sp2-updater": `async (load) => {
    const fmt = { esm: await load("@phenylene/sp2-format", "import"), cjs: await load("@phenylene/sp2-format", "require") };
    const upd = { esm: await load("@phenylene/sp2-updater", "import"), cjs: await load("@phenylene/sp2-updater", "require") };
    const obj = { a: { b: 1 }, list: [1] };
    const results = [];
    for (const f of ["esm", "cjs"]) {
      for (const u of ["esm", "cjs"]) {
        const op = fmt[f].$op().$push("list", 2);
        const path = fmt[f].$path()("a", "b");
        results.push(JSON.stringify(upd[u].update(obj, op, { $set: { [path]: 2 } })) === '{"a":{"b":2},"list":[1,2]}');
      }
    }
    return [fmt.esm !== fmt.cjs, ...results];
  }`,
};

// Runs in a child process with the package directory as cwd, so that the
// package resolves itself by name through its "exports".
const child = `
import { createRequire } from "node:module";
import { join } from "node:path";
const { name, entries, deep, check, cross } = JSON.parse(process.env.SP2_CHECK);
const require = createRequire(join(process.cwd(), "package.json"));
const problems = [];
const kind = (v) => (v === null ? "null" : typeof v);
for (const [key, cjsFile, esmFile] of entries) {
  const spec = name + key.slice(1);
  const cjsPath = require.resolve(spec);
  const esmUrl = import.meta.resolve(spec);
  if (cjsPath !== join(process.cwd(), cjsFile)) problems.push(spec + ": require resolves to " + cjsPath);
  if (esmUrl !== "file://" + join(process.cwd(), esmFile)) problems.push(spec + ": import resolves to " + esmUrl);
  const cjs = require(spec);
  const esm = await import(spec);
  const cjsNames = Object.keys(cjs).sort();
  const esmNames = Object.keys(esm).sort();
  if (cjsNames.join() !== esmNames.join()) {
    problems.push(spec + ": export names differ: require [" + cjsNames + "], import [" + esmNames + "]");
  }
  for (const n of cjsNames) {
    if (kind(esm[n]) !== kind(cjs[n])) problems.push(spec + ": export " + n + " differs in kind");
  }
  if (check && key === ".") {
    const f = (0, eval)(check);
    const [a, b] = [f(cjs), f(esm)];
    if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(spec + ": behaviour differs: " + JSON.stringify([a, b]));
  }
}
if (deep) {
  const viaDeep = require(name + "/lib/" + deep);
  const viaDeepJs = require(name + "/lib/" + deep + ".js");
  if (viaDeep !== require(name) || viaDeepJs !== viaDeep) problems.push(name + "/lib/" + deep + ": not the CommonJS entry");
}
if (cross) {
  const load = (spec, how) => (how === "require" ? require(spec) : import(spec));
  const results = await (0, eval)(cross)(load);
  results.forEach((ok, i) => {
    if (ok !== true) problems.push("cross-copy check " + i + " failed");
  });
}
console.log(JSON.stringify(problems));
`;

/** Relative specifiers without an extension in the ES module build. */
function extensionlessImports(dir) {
  const found = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      found.push(...extensionlessImports(path));
    } else if (/\.(js|d\.ts)$/.test(entry)) {
      const code = readFileSync(path, "utf8");
      const re =
        /(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}(?:\/[^"']*)?)["']/g;
      for (const [, spec] of code.matchAll(re)) {
        if (!/\.(c|m)?js$/.test(spec)) {
          found.push(`${relative(root, path)}: "${spec}"`);
        }
      }
    }
  }
  return found;
}

let failed = false;
let count = 0;
for (const [dir, pkg] of publicPackages()) {
  const problems = [];
  const entries = [];
  for (const [key, value] of Object.entries(pkg.exports ?? {})) {
    if (key.includes("*") || typeof value !== "object") continue;
    entries.push([key, value.require?.default, value.import?.default]);
    if (!value.require || !value.import) {
      problems.push(`exports["${key}"] lacks a require or import condition`);
    }
    // Fallback for resolvers with neither condition: the CommonJS build.
    const keys = Object.keys(value);
    if (
      keys.at(-1) !== "default" ||
      JSON.stringify(value.default) !== JSON.stringify(value.require)
    ) {
      problems.push(`exports["${key}"] lacks a last "default" = "require"`);
    }
  }
  const main = entries.find(([key]) => key === ".");
  if (!main) problems.push(`no "." export`);
  else {
    if (`./${pkg.main}` !== main[1]) problems.push(`main is not ${main[1]}`);
    if (`./${pkg.module}` !== main[2])
      problems.push(`module is not ${main[2]}`);
  }
  const deep = pkg.exports?.["./lib/*"]
    ? pkg.main.replace(/^lib\//, "").replace(/\.js$/, "")
    : null;
  if (problems.length === 0) {
    const result = spawnSync(
      process.execPath,
      ["--input-type=module", "-e", child],
      {
        cwd: dir,
        encoding: "utf8",
        env: {
          ...process.env,
          SP2_CHECK: JSON.stringify({
            name: pkg.name,
            entries,
            deep,
            check: behaviour[pkg.name],
            cross: crossCopy[pkg.name],
          }),
        },
      }
    );
    if (result.status !== 0) {
      problems.push(`failed to load:\n${result.stderr}`);
    } else {
      problems.push(...JSON.parse(result.stdout.trim().split("\n").pop()));
    }
  }
  problems.push(...extensionlessImports(join(dir, "lib", "esm")));
  if (problems.length > 0) {
    failed = true;
    for (const p of problems) console.error(`check:exports: ${pkg.name}: ${p}`);
  }
  count += entries.length;
}
if (!failed) {
  console.log(
    `check:exports: ${count} entry points load with require and import (Node.js ${process.versions.node})`
  );
}
process.exit(failed ? 1 : 0);
