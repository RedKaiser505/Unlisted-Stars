# Publishing to Userscript Directories

Once you push this repository to GitHub, follow the steps below to list **GitHub Unlisted Stars Finder** on the major userscript directories. Replace `<YOUR_USERNAME>/<YOUR_REPO>` with your actual GitHub username and repository name.

## 1. Direct GitHub Raw Install & Auto-Updates

Anyone can install directly from the raw file URL:

- **Browser Session mode (default, zero token):**
  `https://raw.githubusercontent.com/<YOUR_USERNAME>/<YOUR_REPO>/main/github-unlisted-stars.user.js`
- **GraphQL Token mode (fast for 1,000+ stars):**
  `https://raw.githubusercontent.com/<YOUR_USERNAME>/<YOUR_REPO>/main/github-unlisted-stars-graphql.user.js`

To enable automatic updates for GitHub-hosted installs, add these two lines inside the `==UserScript==` metadata block in `src/lib/generateUserscript.ts` (matching the target filename), then run `npm run build:userscript`:

```js
// @updateURL    https://raw.githubusercontent.com/<YOUR_USERNAME>/<YOUR_REPO>/main/github-unlisted-stars.user.js
// @downloadURL  https://raw.githubusercontent.com/<YOUR_USERNAME>/<YOUR_REPO>/main/github-unlisted-stars.user.js
```

> **Note:** Greasy Fork disallows external `@updateURL` / `@downloadURL` overrides when hosted on Greasy Fork (Greasy Fork serves updates from its own URL automatically). If you sync to Greasy Fork, omit those two lines in the Greasy Fork version or let Greasy Fork manage updates via its GitHub webhook sync.

## 2. Ready-to-Paste Listing Copy

- **Name:** `GitHub Unlisted Stars Finder`
- **Short Summary:** `Find, filter, hide inline, and export GitHub starred repositories that are not assigned to any list.`
- **License:** `MIT`
- **Suggested Tags / Categories:** `github`, `stars`, `lists`, `organize`, `tampermonkey`, `export`
- **Description:**
  > GitHub lets you organize starred repositories into lists, but provides no built-in filter to see which stars aren't in any list yet.
  >
  > This userscript adds an **Unlisted Stars** button on `github.com/<username>?tab=stars` that compares all your lists against your starred repositories and opens a searchable, theme-aware drawer.
  >
  > Features:
  > - Zero-token Browser Session mode (works immediately while logged into GitHub)
  > - Optional GraphQL Token variant for accounts with 1,000+ stars
  > - Hide already-listed repos inline on your Stars page
  > - Filter by search query, language, sort order, forks, and archived status
  > - Per-list breakdown and diagnostics view
  > - Export unlisted repos as Markdown, JSON, CSV, or plain URLs

## 3. Directory Submission Steps

### Greasy Fork (`https://greasyfork.org`)
1. Sign in and go to **Account → Post a new script**.
2. Paste the contents of `github-unlisted-stars.user.js` (or configure **Import from URL** using your raw GitHub URL so Greasy Fork can auto-sync on pushes via webhook).
3. Set license to **MIT**, add the description above, and click **Post script**.

### OpenUserJS (`https://openuserjs.org`)
1. Sign in with GitHub and go to **Profile → Scripts → New Script**.
2. Import directly from your GitHub repository (`github-unlisted-stars.user.js`) or paste the file contents.
3. Verify the metadata block and license (`MIT`), then publish.

### ScriptCat (`https://scriptcat.org`)
1. Sign in and select **Create Script**.
2. Paste `github-unlisted-stars.user.js` or link the raw GitHub URL for automatic sync.
3. Add tags (`github`, `stars`, `lists`) and submit.

### GitHub Gist
1. Create a public Gist named `github-unlisted-stars.user.js` containing the file contents.
2. Share the Gist's **Raw** button URL — Tampermonkey and Violentmonkey automatically offer a one-click install prompt.
