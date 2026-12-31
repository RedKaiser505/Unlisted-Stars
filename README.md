# Unlisted-Stars: GitHub Unlisted Stars Finder

[![License: MIT](https://img.shields.io/github/license/RedKaiser505/Unlisted-Stars)](./LICENSE) [![GitHub stars](https://img.shields.io/github/stars/RedKaiser505/Unlisted-Stars)](https://github.com/RedKaiser505/Unlisted-Stars/stargazers) [![Last Commit](https://img.shields.io/github/last-commit/RedKaiser505/Unlisted-Stars)](https://github.com/RedKaiser505/Unlisted-Stars/commits/main) [![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

Find, filter, hide inline, and export GitHub starred repositories that are not assigned to any [GitHub Star List](https://docs.github.com/en/get-started/exploring-projects-on-github/saving-repositories-with-stars#organizing-starred-repositories-with-lists).

This repository includes:
- **Standalone Tampermonkey / Violentmonkey userscripts** ready for one-click install.
- **An interactive web workbench** to customize options, inspect the generated script with syntax highlighting, and test the overlay UI with sample repositories.

![Social preview banner for Unlisted-Stars](docs/assets/social-card.png)

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Quick Start / Installation](#quick-start--installation)
- [Configuration & Usage](#configuration--usage)
- [Running the Web Workbench Locally](#running-the-web-workbench-locally)
- [Privacy & Security](#privacy--security)
- [Troubleshooting](#troubleshooting)
- [Tech Stack](#tech-stack)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Zero-token Browser Session mode (default):** Works immediately using your signed-in GitHub browser session — no Personal Access Token needed.
- **Optional GraphQL Token mode:** Queries `api.github.com/graphql` in batches of 100 for accounts with 1,000+ stars.
- **Inline page filtering:** Click **Hide listed on page** to hide already-organized repositories directly on `github.com/<username>?tab=stars` so you can add unlisted ones using GitHub's native list picker.
- **Searchable light/dark drawer:** Matches GitHub's color theme, supports search, language filter, sort order (`Star order`, `Most stars`, `Recently updated`, `Name A–Z`), and hiding forks or archived repositories.
- **Per-list breakdown & diagnostics:** Inspect how many repos were scanned per list (plus HTTP status, pages scanned, and source hint) with one-click **Copy diagnostics** if GitHub changes its markup.
- **Exports:** Download filtered unlisted repositories as **Markdown**, **JSON**, **CSV**, or plain **URLs**.
- **SPA / Turbo aware:** Handles GitHub's `turbo:load`, `pjax:end`, and client-side navigation automatically.
- **Resilient list parsing:** Supports `h2`, `h3`, `data-hovercard-type="repository"`, `itemprop="name codeRepository"`, lazy `<turbo-frame src>` / `<include-fragment src>` fragments, and React `embeddedData` JSON payloads.

## Screenshots

![Social preview banner for Unlisted-Stars](docs/assets/social-card.png)

## Quick Start / Installation

### Option A: Install directly in Tampermonkey / Violentmonkey

1. Install [Tampermonkey](https://www.tampermonkey.net/) (or [Violentmonkey](https://violentmonkey.github.io/)) in your browser.
   - **Chrome / Edge / Brave (Manifest V3):** Open Extensions → Tampermonkey → Details and enable **Allow User Scripts** (or Developer Mode).
2. Open the raw file URL for your preferred build:
   - **Browser Session mode (no token):** [`https://raw.githubusercontent.com/RedKaiser505/Unlisted-Stars/main/github-unlisted-stars.user.js`](https://raw.githubusercontent.com/RedKaiser505/Unlisted-Stars/main/github-unlisted-stars.user.js)
   - **GraphQL Token mode (1,000+ stars):** [`https://raw.githubusercontent.com/RedKaiser505/Unlisted-Stars/main/github-unlisted-stars-graphql.user.js`](https://raw.githubusercontent.com/RedKaiser505/Unlisted-Stars/main/github-unlisted-stars-graphql.user.js)
3. Click **Install** when prompted by Tampermonkey.
4. Go to `https://github.com/<your-username>?tab=stars` while signed in and click **Unlisted Stars**.

### Option B: Manual Copy / Paste

1. Open Tampermonkey Dashboard → **Create a new script**.
2. Paste the contents of [`github-unlisted-stars.user.js`](./github-unlisted-stars.user.js) (or generate a custom build from the web workbench).
3. Press `Ctrl+S` / `Cmd+S` to save.

## Configuration & Usage

You can customize these values either in the **web workbench UI** before downloading or directly inside the `CONFIG` block at the top of the `.user.js` file:

| Option | Default | Description |
| --- | --- | --- |
| `mode` | `'session'` | `'session'` (uses browser login) or `'graphql'` (uses a GitHub PAT). |
| `usernameOverride` | `''` | Optional GitHub username override; auto-detects signed-in user when empty. |
| `buttonPlacement` | `'both'` | `'toolbar'`, `'floating'`, or `'both'`. |
| `defaultAction` | `'drawer'` | `'drawer'` (open Unlisted Stars drawer) or `'inline'` (hide listed repos on page). |
| `hideForksByDefault` | `false` | Hide forked repositories by default in the drawer. |
| `hideArchivedByDefault` | `false` | Hide archived repositories by default in the drawer. |
| `ignoredLists` | `[]` | List names or slugs to ignore (stars only in ignored lists still appear as unlisted). |
| `concurrency` | `3` | Maximum concurrent list fetches (`1`–`8`). |
| `requestDelayMs` | `180` | Delay in milliseconds between paginated requests (`0`–`2000`). |
| `maxPages` | `150` | Safety cap on pages crawled per list or stars tab (`10`–`500`). |
| `cacheTtlMs` | `30 min` | `sessionStorage` cache TTL (`0` disables caching). |
| `exportFormats` | `['markdown','json','csv','urls']` | Export buttons shown in the drawer footer. |

## Running the Web Workbench Locally

```bash
git clone https://github.com/RedKaiser505/Unlisted-Stars.git
cd Unlisted-Stars
npm install
npm run dev
```

Useful scripts:

```bash
npm run build            # Build the React + Vite web workbench
npm run build:userscript # Regenerate and syntax-check standalone .user.js files
npm run lint             # TypeScript type-check (tsc --noEmit)
npm run preview          # Preview the production build locally
```

## Privacy & Security

- **100% client-side:** The userscript runs exclusively on `https://github.com/*` inside your browser. No third-party servers, telemetry, or analytics are used.
- **Safe DOM rendering:** Repository names and descriptions are inserted using `textContent` and explicit DOM builders — never `innerHTML`.
- **Optional PAT handling:** In GraphQL mode, your token is stored locally in Tampermonkey storage (`GM_setValue`) and sent only in the `Authorization: Bearer` header to `https://api.github.com/graphql`. Use a classic token with `read:user` (or a fine-grained token with starring read access).

## Troubleshooting

- **0 repos read from your lists:** Click **Lists (N)** inside the drawer to see the per-list count, HTTP status, and source hint. If needed, click **Copy diagnostics** and open an issue, or switch to the GraphQL build.
- **HTTP 429 rate-limit errors:** Lower `concurrency` to `1–2` and raise `requestDelayMs` to `350–500`.
- **Over 1,000 stars:** Use `github-unlisted-stars-graphql.user.js` for much faster scanning.
- **Button doesn't appear after navigating:** Refresh once on `?tab=stars` or trigger **Find Unlisted GitHub Stars** from the Tampermonkey toolbar menu.

## Tech Stack

- **Languages:** TypeScript, JavaScript, HTML, CSS
- **Web Workbench:** React 19, Vite 8, Tailwind CSS 4, Lucide React
- **Build & Tooling:** esbuild, tsx, Express
- **Runtime Targets:** Tampermonkey / Violentmonkey userscripts on GitHub

## Publishing to Userscript Directories

See [`PUBLISHING.md`](./PUBLISHING.md) for ready-to-paste copy and submission instructions for Greasy Fork, OpenUserJS, ScriptCat, and GitHub Gist.

## Contributing

Contributions are welcome — see [`CONTRIBUTING.md`](./CONTRIBUTING.md) and [`CHANGELOG.md`](./CHANGELOG.md).

## License

Licensed under the [MIT License](./LICENSE).
