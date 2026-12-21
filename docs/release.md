# Release procedure

Versioning and publishing use [Changesets](https://changesets.dev), as in phenylene. The four published packages (`@phenylene/sp2`, `@phenylene/sp2-format`, `@phenylene/sp2-retriever`, `@phenylene/sp2-updater`) form one `fixed` group in `.changeset/config.json` and always have the same version. Publishing is manual; GitHub Actions does not publish.

None of the packages has been published yet. The first release is 1.7.0 (`docs/adr/0001-fork-and-toolchain.md`).

## Pull requests: write a changeset

A pull request that makes a user-visible change (public API, behaviour, types, published files, runtime requirements) adds a changeset:

```bash
pnpm changeset
```

Pick the packages and the bump (major / minor / patch) and describe the change for users, in English: the text goes into each package's `CHANGELOG.md`. For a breaking change, say what changes and what users have to do. Because of the `fixed` group, one major bump makes every package major.

- Changes to tests, documentation or CI only need no changeset.
- CI (the `changeset` job, pull requests only) fails when a pull request changes a package's `src/**` (`changedFilePatterns`) without a changeset. Add `pnpm changeset add --empty` for a change that needs no release. Locally: `pnpm changeset status --since=origin/phenylene-master --verbose`.
- Dependency changes in `package.json` are not detected by CI; add a changeset yourself when they affect users.

## Publishing permissions

- Publishing to the `@phenylene` scope requires the npm org `phenylene`, the same scope as phenylene's packages (phenylene's `docs/release.md` describes creating the org before the first publish). Whoever publishes must be a member of that org with permission to create packages in the scope, and should use 2FA (npm asks for an OTP).
- All four packages are new on npm, so the first publish creates them. Scoped packages are published as restricted unless told otherwise; `publishConfig.access: "public"` in each `package.json` and `access: "public"` in `.changeset/config.json` make them public. After the first publish, grant the release team write access per package (`npm access grant read-write phenylene:<team> @phenylene/sp2`).
- The `sp2` and `@sp2/*` packages on npm belong to the original project and are never published from this repository.

## Procedure

### 1. The version bump pull request

```bash
git switch phenylene-master && git pull
pnpm install --frozen-lockfile
pnpm changeset status --verbose        # the versions to be published
git switch -c release/<version>
pnpm version-packages                  # changeset version + pnpm install --lockfile-only
```

`changeset version` consumes `.changeset/*.md`, bumps `version` in each `package.json` and writes the `CHANGELOG.md` files (`workspace:^` dependencies stay as they are). Check that all four packages have the same version and read the changelogs, commit, and merge the pull request into `phenylene-master`.

### 2. Publishing

On `phenylene-master`, after the merge:

```bash
git switch phenylene-master && git pull
pnpm install --frozen-lockfile
pnpm release                           # check:release → clean → turbo build --force → changeset publish
```

- **A published version cannot be taken back** (even after unpublishing, the version cannot be reused). `scripts/check-release.mjs` (also `pnpm check:release`) refuses while changesets are pending (`.changeset/*.md`; skipped in prerelease mode, `.changeset/pre.json`) or while the packages do not share one version: before the version bump is merged, a publish would release the current, unreleased versions (1.6.4 until the first `changeset version`). `pnpm release` runs it first, and every package runs it as `prepublishOnly`, so a direct `pnpm publish`, `pnpm publish -r` or `changeset publish` is refused too. Never publish with `--ignore-scripts`, which skips it; use `pnpm release`.
- `pnpm release` removes `lib/` and builds without the turbo cache, so that no output of deleted sources is published.
- `changeset publish` runs `pnpm publish` per package, which replaces `workspace:^` with `^<version>`. It skips versions already on npm, so after a partial failure run it again.
- Pass an OTP with `pnpm release --otp <code>`.
- It creates a local git tag per published package (`@phenylene/sp2@<version>`, …). Push them with `git push --follow-tags`.

### Dry run

To look at the tarballs without publishing:

```bash
pnpm clean && pnpm turbo run build --force
pnpm check:pack                                    # contents and types of each tarball
pnpm publish -r --dry-run --no-git-checks --ignore-scripts   # pnpm's list of what would be published
```

`--ignore-scripts` skips the `prepublishOnly` guard, which refuses a dry run too while changesets are pending; use it only with `--dry-run`. `pnpm check:dts`, `pnpm check:exports`, `pnpm check:pack` and `pnpm check:differential` also run in CI.

### Prerelease (optional)

```bash
pnpm changeset pre enter next
pnpm version-packages                  # e.g. 1.7.0-next.0
pnpm release                           # published under the dist-tag next
pnpm changeset pre exit                # before the stable release
```

## Provenance

npm provenance needs publishing from CI with OIDC; publishing from a local machine cannot attach it, so `publishConfig.provenance` is not set. Publishing from CI would be a separate decision.
