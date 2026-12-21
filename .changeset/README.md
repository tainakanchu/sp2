# Changesets

Each Markdown file in this directory (other than this README) is a changeset: the packages a change releases, the bump type and a user-facing description that goes into their `CHANGELOG.md`. Add one with `pnpm changeset` in the pull request that makes the change.

The four published packages (`@phenylene/sp2`, `@phenylene/sp2-format`, `@phenylene/sp2-retriever`, `@phenylene/sp2-updater`) are versioned together (`fixed` in `config.json`). The release procedure is in `docs/release.md`.
