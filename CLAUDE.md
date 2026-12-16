# EISSS dashboard

React 18, TypeScript and Vite prototype. No backend: the PMS tabs keep one sample database in localStorage through `src/pms/store.ts`. Business rules live in `src/pms/rules.ts`, the model and sample data in `src/pms/model.ts`.

## Commits and the changelog

- Commit subjects follow conventional commits: `type(scope): description`, with types `feat fix perf refactor security revert docs style test build ci chore`. Add `!` for a breaking change. `npm install` installs a commit-msg hook that checks this, and PR titles are checked in CI because squash merging makes the title the commit.
- Every commit on `main` is recorded in `CHANGELOG.md` by the Changelog workflow. Do not hand-edit released sections.
- After any commit, push or merge you make, run the `release-scribe` agent so the Unreleased notes stay readable. Commit its edit as `docs(changelog): ...`.
- Versions are cut only through the Release workflow (Actions tab). Do not tag or bump `package.json` by hand.
- Never add AI attribution or Co-Authored-By lines to commits or PRs.

## Checks

`npm run check` runs lint, typecheck, the token check and the tests. CI runs the same plus `npm run build` on every PR. `npm run perf` prints timings with 2,000 projects and 5,000 cost entries next to the normal sample. CI does not run it. `npm run hunt` uses the app at random as every role and checks the page and the data after each step. A nightly workflow runs it with new seeds and puts findings in an issue. Repeat one with `HUNT_SEED=<seed>`, and fix it with a normal test. Rules the data must always meet are in `src/hunt/integrity.ts`. Tests live next to the code (`src/pms/*.test.ts`, `scripts/lib/*.test.mjs`). A bug fix comes with a test that failed before it. `npm run check:tokens` keeps styles on the design scale in `src/design/tokens.ts`.

## Style

User-facing text: short plain sentences, no em dashes, no Oxford commas. Dropdowns use the themed `Picker` (`src/components/Picker.tsx`), never a native `<select>`.
