# Contributing

Contributions, bug reports, and GitHub DOM fixes are welcome.

## Project Structure

- `src/lib/generateUserscript.ts` — **Single source of truth** for the Tampermonkey userscript template and configuration generator.
- `scripts/build-userscript.ts` — Generates and syntax-checks the standalone `.user.js` files at the repository root.
- `github-unlisted-stars.user.js` — Standalone Browser Session build (generated, do not hand-edit).
- `github-unlisted-stars-graphql.user.js` — Standalone GraphQL Token build (generated, do not hand-edit).
- `src/components/` — Interactive web configurator, syntax-highlighted viewer, and preview sandbox.

## Making Changes

1. Install dependencies:
   ```bash
   npm install
   ```
2. Edit `src/lib/generateUserscript.ts` (for userscript changes) or `src/components/*` (for the web workbench).
3. Regenerate the standalone userscript files:
   ```bash
   npm run build:userscript
   ```
4. Verify TypeScript checks and production build:
   ```bash
   npm run lint
   npm run build
   ```
5. Test the generated `.user.js` in Tampermonkey or Violentmonkey on `https://github.com/<your-username>?tab=stars`.

## Reporting List Parsing Issues

If GitHub updates its HTML markup and a scan reports `0` repositories in one or more lists:

1. Open the **Unlisted Stars** drawer on GitHub.
2. Click **Copy diagnostics** (or inspect **Lists (N)**).
3. Include the JSON snippet in your issue (it contains only list names, slugs, repo counts, HTTP statuses, and source hints — no tokens or cookies).

## Release Checklist

- Bump the version in `package.json` and the `@version` header in `src/lib/generateUserscript.ts`.
- Bump `cacheKeyPrefix` if the cached result schema changes.
- Update `CHANGELOG.md`.
- Run `npm run build:userscript`, `npm run lint`, and `npm run build`.
- Commit the regenerated `.user.js` files alongside your source changes.
