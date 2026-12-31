# Changelog

All notable changes to GitHub Unlisted Stars Finder are documented in this file.

## [1.5.0] - 2026-12-30

### Fixed
- Fixed list repository extraction returning `0` repos when `.d-inline-block.mb-1` matched non-repository blocks on GitHub list pages.
- Fixed `parseRepoPath` rejecting absolute GitHub URLs and trailing slashes.
- Added fallback extraction across `h2`, `h3`, `a[data-hovercard-type="repository"]`, `a[itemprop="name codeRepository"]`, lazy `<turbo-frame src>` / `<include-fragment src>` fragments, and React `script[data-target="react-app.embeddedData"]` payloads.
- Added visited-URL tracking to prevent pagination loops.
- Bumped `sessionStorage` cache key prefix from `gh_unlisted_stars_v1_` to `gh_unlisted_stars_v2_` so stale empty results are automatically bypassed.

### Added
- Added per-list breakdown view (`Lists (N)`) showing repo count, pages scanned, HTTP status, source hint (`html` / `lazy-frame`), and any errors for each list.
- Added a warning banner with a **Copy diagnostics** button when lists exist but 0 listed repositories are detected.
- Added standalone build script (`npm run build:userscript`) outputting syntax-checked `github-unlisted-stars.user.js` and `github-unlisted-stars-graphql.user.js`.

## [1.4.0] - 2026-12-30

### Added
- Initial Tampermonkey userscript supporting both zero-token **Browser Session** mode and optional **GraphQL Token** mode.
- Native light/dark drawer overlay with search, language filter, sort, fork/archived filters, copy repo name, and Markdown / JSON / CSV / URL exports.
- Inline filter toggle (**Hide listed on page**) for organizing directly on `github.com/<user>?tab=stars`.
- Interactive web configurator, live syntax-highlighted code viewer, and sample preview sandbox.
