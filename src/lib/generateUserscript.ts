export type ScanMode = 'session' | 'graphql';
export type ButtonPlacement = 'toolbar' | 'floating' | 'both';
export type DefaultAction = 'drawer' | 'inline';
export type ExportFormat = 'markdown' | 'json' | 'csv' | 'urls';

export interface ScriptConfig {
  mode: ScanMode;
  usernameOverride: string;
  buttonPlacement: ButtonPlacement;
  defaultAction: DefaultAction;
  hideForksByDefault: boolean;
  hideArchivedByDefault: boolean;
  ignoredLists: string;
  concurrency: number;
  requestDelayMs: number;
  maxPages: number;
  cacheTtlMinutes: number;
  exportFormats: ExportFormat[];
}

export const DEFAULT_CONFIG: ScriptConfig = {
  mode: 'session',
  usernameOverride: '',
  buttonPlacement: 'both',
  defaultAction: 'drawer',
  hideForksByDefault: false,
  hideArchivedByDefault: false,
  ignoredLists: '',
  concurrency: 3,
  requestDelayMs: 180,
  maxPages: 150,
  cacheTtlMinutes: 30,
  exportFormats: ['markdown', 'json', 'csv', 'urls'],
};

function sanitizeStringArray(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function escapeJsString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ');
}

export function generateUserscript(config: ScriptConfig): string {
  const ignoredListArray = sanitizeStringArray(config.ignoredLists);
  const exportsJson = JSON.stringify(
    config.exportFormats.length > 0 ? config.exportFormats : ['markdown']
  );
  const usernameLiteral = escapeJsString(config.usernameOverride.trim());
  const ignoredJson = JSON.stringify(ignoredListArray);
  const grants =
    config.mode === 'graphql'
      ? [
          '// @grant        GM_getValue',
          '// @grant        GM_setValue',
          '// @grant        GM_deleteValue',
          '// @grant        GM_registerMenuCommand',
          '// @connect      api.github.com',
        ]
      : ['// @grant        GM_registerMenuCommand'];

  return `// ==UserScript==
// @name         GitHub Unlisted Stars Finder
// @namespace    https://github.com/unlisted-stars
// @version      1.5.0
// @description  Find and filter GitHub starred repositories that are not assigned to any list.
// @author       Unlisted Stars
// @match        https://github.com/*
// @run-at       document-idle
${grants.join('\n')}
// @license      MIT
// ==/UserScript==

(() => {
  'use strict';

  const CONFIG = {
    mode: '${config.mode}', // 'session' (zero token) | 'graphql' (PAT, fast for 1,000+ stars)
    usernameOverride: '${usernameLiteral}',
    buttonPlacement: '${config.buttonPlacement}', // 'toolbar' | 'floating' | 'both'
    defaultAction: '${config.defaultAction}', // 'drawer' | 'inline'
    hideForksByDefault: ${config.hideForksByDefault},
    hideArchivedByDefault: ${config.hideArchivedByDefault},
    ignoredLists: ${ignoredJson},
    concurrency: ${Math.max(1, Math.min(8, config.concurrency))},
    requestDelayMs: ${Math.max(0, Math.min(2000, config.requestDelayMs))},
    maxPages: ${Math.max(10, Math.min(500, config.maxPages))},
    cacheTtlMs: ${Math.max(0, Math.min(240, config.cacheTtlMinutes))} * 60 * 1000,
    exportFormats: ${exportsJson},
    cacheKeyPrefix: 'gh_unlisted_stars_v2_',
    tokenStorageKey: 'gh_unlisted_stars_pat',
  };

  const RESERVED_OWNERS = new Set([
    'stars',
    'topics',
    'features',
    'settings',
    'notifications',
    'marketplace',
    'explore',
    'sponsors',
    'issues',
    'pulls',
    'codespaces',
    'discussions',
    'collections',
    'events',
    'organizations',
    'orgs',
    'apps',
    'login',
    'logout',
    'signup',
    'search',
    'trending',
    'account',
    'new',
    'watching',
  ]);

  let state = {
    scanning: false,
    abortController: null,
    inlineFilterActive: false,
    results: null, // { username, scannedAt, totalStars, listCount, listedCount, listedSet, unlisted, lists }
    search: '',
    language: 'ALL',
    sort: 'order',
    hideForks: CONFIG.hideForksByDefault,
    hideArchived: CONFIG.hideArchivedByDefault,
    statusText: '',
    progressPct: 0,
    errorText: '',
    showListBreakdown: false,
  };

  let lastUrl = location.href;
  let stylesInjected = false;

  // Safe DOM builder — never injects untrusted HTML strings
  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === 'className') {
        node.className = value;
      } else if (key === 'text') {
        node.textContent = String(value);
      } else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === 'style' && typeof value === 'object') {
        Object.assign(node.style, value);
      } else {
        node.setAttribute(key, value === true ? '' : String(value));
      }
    }
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
      if (child == null || child === false) continue;
      node.appendChild(
        typeof child === 'string' || typeof child === 'number'
          ? document.createTextNode(String(child))
          : child
      );
    }
    return node;
  }

  function sleep(ms, signal) {
    if (!ms) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const id = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(id);
            reject(new DOMException('Aborted', 'AbortError'));
          },
          { once: true }
        );
      }
    });
  }

  function getLoggedInUser() {
    if (CONFIG.usernameOverride) return CONFIG.usernameOverride;
    const meta = document.querySelector('meta[name="user-login"]');
    return meta && meta.content ? meta.content.trim() : '';
  }

  function getPageContext() {
    const me = getLoggedInUser();
    const url = new URL(location.href);
    const path = url.pathname.replace(/\\/+$/, '');
    const tab = url.searchParams.get('tab');

    if (path === '/stars' && me) {
      return { isStarsPage: true, isOwnStars: true, username: me };
    }

    const match = path.match(/^\\/([^/]+)$/);
    if (match && tab === 'stars') {
      const pageUser = match[1];
      return {
        isStarsPage: true,
        isOwnStars: Boolean(me && pageUser.toLowerCase() === me.toLowerCase()),
        username: pageUser,
      };
    }

    if (/^\\/stars\\/[^/]+\\/lists\\//i.test(path)) {
      const owner = path.split('/')[2];
      return {
        isStarsPage: true,
        isOwnStars: Boolean(me && owner.toLowerCase() === me.toLowerCase()),
        username: owner,
      };
    }

    return { isStarsPage: false, isOwnStars: false, username: me };
  }

  function isDarkMode() {
    const root = document.documentElement;
    const mode = root.getAttribute('data-color-mode');
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function injectStyles() {
    if (stylesInjected) return;
    stylesInjected = true;
    const css = \`
      .gus-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 0 12px;
        font-size: 13px;
        font-weight: 500;
        line-height: 1;
        border-radius: 6px;
        cursor: pointer;
        border: 1px solid var(--borderColor-default, rgba(31, 35, 40, 0.15));
        background: var(--button-default-bgColor-rest, #f6f8fa);
        color: var(--button-default-fgColor-rest, #24292f);
        white-space: nowrap;
        font-family: inherit;
        transition: background-color 120ms ease, border-color 120ms ease;
      }
      .gus-btn:hover {
        background: var(--button-default-bgColor-hover, #eaeef2);
      }
      .gus-btn-primary {
        background: #0969da;
        color: #ffffff;
        border-color: #0969da;
      }
      .gus-btn-primary:hover {
        background: #0860ca;
        border-color: #0860ca;
      }
      .gus-btn-count {
        font-variant-numeric: tabular-nums;
        font-size: 12px;
        opacity: 0.78;
      }
      .gus-fab {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 9998;
        height: 40px;
        padding: 0 16px;
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16);
      }
      .gus-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10000;
        background: rgba(15, 23, 42, 0.5);
        display: flex;
        justify-content: flex-end;
      }
      .gus-drawer {
        width: min(680px, 100vw);
        height: 100vh;
        background: #ffffff;
        color: #1f2328;
        display: flex;
        flex-direction: column;
        box-shadow: -12px 0 40px rgba(15, 23, 42, 0.2);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
      }
      .gus-drawer[data-dark="true"] {
        background: #0d1117;
        color: #e6edf3;
        border-left: 1px solid #30363d;
      }
      .gus-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 16px 20px;
        border-bottom: 1px solid rgba(127, 138, 150, 0.25);
      }
      .gus-title {
        font-size: 16px;
        font-weight: 600;
        margin: 0;
      }
      .gus-meta {
        font-size: 12px;
        color: #656d76;
        margin-top: 2px;
        font-variant-numeric: tabular-nums;
      }
      .gus-drawer[data-dark="true"] .gus-meta {
        color: #8b949e;
      }
      .gus-controls {
        padding: 12px 20px;
        border-bottom: 1px solid rgba(127, 138, 150, 0.2);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .gus-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }
      .gus-input,
      .gus-select {
        height: 32px;
        padding: 0 10px;
        font-size: 13px;
        border-radius: 6px;
        border: 1px solid rgba(127, 138, 150, 0.35);
        background: transparent;
        color: inherit;
        font-family: inherit;
      }
      .gus-input {
        flex: 1 1 200px;
      }
      .gus-progress-track {
        height: 4px;
        width: 100%;
        background: rgba(127, 138, 150, 0.2);
        overflow: hidden;
      }
      .gus-progress-bar {
        height: 100%;
        background: #0969da;
        transition: width 150ms ease;
      }
      .gus-list {
        flex: 1;
        overflow-y: auto;
        padding: 0;
        margin: 0;
        list-style: none;
      }
      .gus-item {
        padding: 14px 20px;
        border-bottom: 1px solid rgba(127, 138, 150, 0.16);
        display: flex;
        justify-content: space-between;
        gap: 12px;
        align-items: flex-start;
      }
      .gus-item:hover {
        background: rgba(127, 138, 150, 0.06);
      }
      .gus-repo-link {
        font-size: 14px;
        font-weight: 600;
        color: #0969da;
        text-decoration: none;
        word-break: break-word;
      }
      .gus-drawer[data-dark="true"] .gus-repo-link {
        color: #58a6ff;
      }
      .gus-repo-link:hover {
        text-decoration: underline;
      }
      .gus-desc {
        font-size: 13px;
        color: #57606a;
        margin: 4px 0 6px;
        line-height: 1.45;
      }
      .gus-drawer[data-dark="true"] .gus-desc {
        color: #8b949e;
      }
      .gus-submeta {
        font-size: 12px;
        color: #656d76;
        font-variant-numeric: tabular-nums;
      }
      .gus-drawer[data-dark="true"] .gus-submeta {
        color: #8b949e;
      }
      .gus-footer {
        padding: 12px 20px;
        border-top: 1px solid rgba(127, 138, 150, 0.22);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .gus-empty {
        padding: 40px 24px;
        text-align: center;
        font-size: 14px;
        color: #656d76;
      }
      .gus-inline-banner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 14px;
        margin: 12px 0;
        border-radius: 6px;
        border: 1px solid rgba(9, 105, 218, 0.3);
        background: rgba(9, 105, 218, 0.06);
        font-size: 13px;
      }
      .gus-inline-hidden {
        display: none !important;
      }
      .gus-inline-listed-dim {
        opacity: 0.45;
      }
    \`;
    const style = document.createElement('style');
    style.id = 'gus-styles';
    style.textContent = css;
    document.head.appendChild(style);
  }

  function loadCache(username) {
    if (!CONFIG.cacheTtlMs) return null;
    try {
      const raw = sessionStorage.getItem(CONFIG.cacheKeyPrefix + username.toLowerCase());
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.scannedAt > CONFIG.cacheTtlMs) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function saveCache(username, data) {
    if (!CONFIG.cacheTtlMs) return;
    try {
      sessionStorage.setItem(CONFIG.cacheKeyPrefix + username.toLowerCase(), JSON.stringify(data));
    } catch {
      // sessionStorage quota exceeded — ignore gracefully
    }
  }

  function parseNumber(text) {
    if (!text) return 0;
    const cleaned = text.trim().replace(/,/g, '').toLowerCase();
    const match = cleaned.match(/^([\\d.]+)\\s*([km])?$/);
    if (!match) return 0;
    const n = parseFloat(match[1]);
    if (match[2] === 'k') return Math.round(n * 1000);
    if (match[2] === 'm') return Math.round(n * 1000000);
    return Math.round(n);
  }

  function parseRepoPath(href) {
    if (!href) return null;
    try {
      const url = new URL(href, 'https://github.com');
      if (!/(^|\\.)github\\.com$/i.test(url.hostname)) return null;
      const path = url.pathname.replace(/\\/+$/, '');
      const match = path.match(/^\\/([^/]+)\\/([^/]+)$/);
      if (!match) return null;
      const owner = match[1];
      const repo = match[2];
      if (RESERVED_OWNERS.has(owner.toLowerCase())) return null;
      if (['followers', 'following', 'stars', 'lists', 'repositories'].includes(repo.toLowerCase())) {
        return null;
      }
      return \`\${owner}/\${repo}\`;
    } catch {
      return null;
    }
  }

  function getNextPageUrl(doc, currentUrl) {
    const relNext = doc.querySelector('a[rel="next"]');
    if (relNext && relNext.getAttribute('href')) {
      return new URL(relNext.getAttribute('href'), currentUrl).href;
    }
    const nextClass = doc.querySelector(
      '.paginate-container a.next_page, .pagination a.next_page, a[aria-label*="Next" i]'
    );
    if (nextClass && nextClass.getAttribute('href')) {
      return new URL(nextClass.getAttribute('href'), currentUrl).href;
    }
    const links = Array.from(
      doc.querySelectorAll('.paginate-container a, .pagination a, nav[aria-label*="Pagination" i] a')
    );
    const nextText = links.find((a) => /^next(\\s*[→›»])?$/i.test((a.textContent || '').trim()));
    if (nextText && nextText.getAttribute('href')) {
      return new URL(nextText.getAttribute('href'), currentUrl).href;
    }
    return null;
  }

  async function fetchHtml(url, signal) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { Accept: 'text/html,application/xhtml+xml' },
      signal,
    });
    if (res.status === 429) {
      throw new Error('GitHub rate limited requests (HTTP 429). Wait a minute or raise Request Delay.');
    }
    if (!res.ok) {
      throw new Error(\`Request failed (\${res.status}) for \${url}\`);
    }
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return { doc, finalUrl: res.url || url, status: res.status };
  }

  function extractListsFromDoc(doc, username, baseUrl = 'https://github.com') {
    const lowerUser = username.toLowerCase();
    const seen = new Set();
    const lists = [];
    const anchors = doc.querySelectorAll('a[href*="/lists/"]');

    for (const a of anchors) {
      const rawHref = a.getAttribute('href') || '';
      let parsed;
      try {
        parsed = new URL(rawHref, baseUrl);
      } catch {
        continue;
      }
      if (!/(^|\\.)github\\.com$/i.test(parsed.hostname)) continue;
      const path = parsed.pathname.replace(/\\/+$/, '');
      const match = path.match(/^\\/stars\\/([^/]+)\\/lists\\/([^/]+)$/i);
      if (!match) continue;
      if (match[1].toLowerCase() !== lowerUser) continue;

      const slug = match[2];
      if (slug.toLowerCase() === 'new') continue;

      const nameEl = a.querySelector('h3, h2, .f4, span.Truncate-text, span');
      const name = (nameEl ? nameEl.textContent : a.textContent || slug)
        .replace(/\\s+/g, ' ')
        .replace(/\\d+\\s+repositor(y|ies)/i, '')
        .trim() || slug;

      const lowerSlug = slug.toLowerCase();
      const lowerName = name.toLowerCase();
      if (seen.has(lowerSlug)) continue;
      seen.add(lowerSlug);

      if (CONFIG.ignoredLists.includes(lowerSlug) || CONFIG.ignoredLists.includes(lowerName)) {
        continue;
      }

      lists.push({
        slug,
        name,
        url: \`https://github.com/stars/\${match[1]}/lists/\${slug}\`,
        foundCount: 0,
        pages: 0,
        status: 0,
        error: '',
        sourceHint: '',
      });
    }
    return lists;
  }

  function isExcludedRepoAnchor(a) {
    if (!a) return true;
    if (a.closest('header, nav, footer, .AppHeader, .subnav, .paginate-container, .pagination, aside, .blankslate, template, dialog, menu')) {
      return true;
    }
    const prevText = a.previousSibling && a.previousSibling.textContent ? a.previousSibling.textContent : '';
    if (/forked from\\s*$/i.test(prevText)) return true;
    return false;
  }

  function buildRepoRecord(fullName, card) {
    const descEl = card ? card.querySelector('p[itemprop="description"], p.color-fg-muted, .py-1 p, p') : null;
    const langEl = card ? card.querySelector('[itemprop="programmingLanguage"]') : null;
    const starsEl = card ? card.querySelector('a[href$="/stargazers"]') : null;
    const timeEl = card ? card.querySelector('relative-time') : null;
    const cardText = card ? card.textContent || '' : '';
    return {
      fullName,
      url: \`https://github.com/\${fullName}\`,
      description: descEl ? descEl.textContent.replace(/\\s+/g, ' ').trim() : '',
      language: langEl ? langEl.textContent.trim() : '',
      stars: starsEl ? parseNumber(starsEl.textContent) : 0,
      updatedAt: timeEl ? timeEl.getAttribute('datetime') || '' : '',
      isFork: /\\bForked from\\b/i.test(cardText),
      isArchived: /\\bPublic archive\\b|\\bArchived\\b/i.test(cardText),
    };
  }

  function extractReposFromEmbeddedJson(doc) {
    const repos = [];
    const seen = new Set();
    const scripts = doc.querySelectorAll('script[data-target="react-app.embeddedData"], script[type="application/json"]');

    function walk(val) {
      if (!val || typeof val !== 'object') return;
      if (Array.isArray(val)) {
        for (const item of val) walk(item);
        return;
      }
      const candidateName =
        (typeof val.nameWithOwner === 'string' && val.nameWithOwner) ||
        (typeof val.nwo === 'string' && val.nwo) ||
        (val.owner && typeof val.owner.login === 'string' && typeof val.name === 'string'
          ? \`\${val.owner.login}/\${val.name}\`
          : '');
      if (candidateName && /^[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+$/.test(candidateName)) {
        const key = candidateName.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          repos.push({
            fullName: candidateName,
            url: \`https://github.com/\${candidateName}\`,
            description: typeof val.description === 'string' ? val.description : '',
            language:
              (val.primaryLanguage && typeof val.primaryLanguage.name === 'string' && val.primaryLanguage.name) ||
              (typeof val.language === 'string' ? val.language : ''),
            stars: Number(val.stargazerCount ?? val.stars ?? 0) || 0,
            updatedAt: typeof val.pushedAt === 'string' ? val.pushedAt : '',
            isFork: Boolean(val.isFork),
            isArchived: Boolean(val.isArchived),
          });
        }
      }
      for (const v of Object.values(val)) {
        if (v && typeof v === 'object') walk(v);
      }
    }

    for (const s of scripts) {
      const txt = s.textContent || '';
      if (!txt || (!txt.includes('nameWithOwner') && !txt.includes('"nwo"'))) continue;
      try {
        walk(JSON.parse(txt));
      } catch {
        // ignore non-JSON or malformed blocks
      }
    }
    return repos;
  }

  function extractRepoCards(doc, opts = {}) {
    const isListPage = Boolean(opts.isListPage);
    const repos = [];
    const seen = new Set();

    const scopes = isListPage
      ? [
          doc.querySelector('#user-list-repositories'),
          doc.querySelector('turbo-frame#user-list-repositories'),
          doc.querySelector('[data-hpc]'),
          doc.querySelector('main'),
          doc,
        ].filter(Boolean)
      : [
          doc.querySelector('#user-starred-repos'),
          doc.querySelector('turbo-frame#user-starred-repos'),
          doc.querySelector('[data-hpc]'),
          doc.querySelector('main'),
          doc,
        ].filter(Boolean);

    const primarySelector =
      'h3 a[href], h2 a[href], a[data-hovercard-type="repository"][href], a[itemprop="name codeRepository"][href]';

    for (const scope of scopes) {
      const anchors = Array.from(scope.querySelectorAll(primarySelector));
      for (const a of anchors) {
        if (isExcludedRepoAnchor(a)) continue;
        const fullName = parseRepoPath(a.getAttribute('href'));
        if (!fullName) continue;
        const key = fullName.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const card = a.closest('.col-12, li, article, .border-bottom, .Box-row') || a.parentElement;
        repos.push(buildRepoRecord(fullName, card));
      }
      if (repos.length > 0) return repos;
    }

    // Fallback for list pages with plain repository links inside list container
    if (isListPage) {
      const listContainer =
        doc.querySelector('#user-list-repositories') ||
        doc.querySelector('turbo-frame#user-list-repositories') ||
        doc.querySelector('[id*="list-repos"]');
      if (listContainer) {
        const allAnchors = Array.from(listContainer.querySelectorAll('a[href]'));
        for (const a of allAnchors) {
          if (isExcludedRepoAnchor(a)) continue;
          const fullName = parseRepoPath(a.getAttribute('href'));
          if (!fullName) continue;
          const key = fullName.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          const card = a.closest('.col-12, li, article, .border-bottom, .Box-row') || a.parentElement;
          repos.push(buildRepoRecord(fullName, card));
        }
        if (repos.length > 0) return repos;
      }
    }

    // Final fallback: React embedded JSON payload
    const embeddedRepos = extractReposFromEmbeddedJson(doc);
    if (embeddedRepos.length > 0) return embeddedRepos;

    return repos;
  }

  function getLazyFrameUrls(doc, baseUrl) {
    const urls = [];
    const seen = new Set();
    const nodes = doc.querySelectorAll(
      'turbo-frame#user-list-repositories[src], turbo-frame#user-starred-repos[src], turbo-frame[src*="/lists/"][src], turbo-frame[src*="repositories"][src], include-fragment[src*="/lists/"], include-fragment[src*="repositories"], include-fragment[src*="user-list"]'
    );
    for (const node of nodes) {
      const raw = node.getAttribute('src');
      if (!raw) continue;
      try {
        const full = new URL(raw, baseUrl).href;
        if (!seen.has(full)) {
          seen.add(full);
          urls.push(full);
        }
      } catch {
        // ignore invalid src
      }
    }
    return urls;
  }

  async function runWithConcurrency(items, limit, worker) {
    let idx = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (idx < items.length) {
        const current = idx++;
        await worker(items[current], current);
      }
    });
    await Promise.all(runners);
  }

  async function scanViaSession(username, signal, onProgress) {
    onProgress('Loading your star lists...', 5);
    const firstUrl = \`https://github.com/\${encodeURIComponent(username)}?tab=stars\`;
    const firstResp = await fetchHtml(firstUrl, signal);
    const lists = extractListsFromDoc(firstResp.doc, username, firstResp.finalUrl);

    const listedSet = new Set();
    let listsDone = 0;

    if (lists.length > 0) {
      await runWithConcurrency(lists, CONFIG.concurrency, async (list) => {
        const visited = new Set();
        const queue = [list.url];
        let pages = 0;
        let listFound = 0;

        try {
          while (queue.length > 0 && pages < CONFIG.maxPages) {
            const targetUrl = queue.shift();
            if (!targetUrl || visited.has(targetUrl)) continue;
            visited.add(targetUrl);
            pages++;

            const resp = await fetchHtml(targetUrl, signal);
            list.status = resp.status;
            if (resp.finalUrl && resp.finalUrl !== targetUrl) {
              visited.add(resp.finalUrl);
            }

            const repos = extractRepoCards(resp.doc, { isListPage: true });
            if (repos.length > 0) {
              for (const repo of repos) {
                const key = repo.fullName.toLowerCase();
                if (!listedSet.has(key)) listedSet.add(key);
                listFound++;
              }
              list.sourceHint = list.sourceHint || 'html';
            } else {
              // Check for lazy-loaded turbo-frame / include-fragment sources on page
              const lazyUrls = getLazyFrameUrls(resp.doc, resp.finalUrl);
              for (const lazy of lazyUrls) {
                if (!visited.has(lazy)) {
                  queue.push(lazy);
                  list.sourceHint = 'lazy-frame';
                }
              }
            }

            const nextUrl = getNextPageUrl(resp.doc, resp.finalUrl);
            if (nextUrl && !visited.has(nextUrl)) {
              queue.push(nextUrl);
              await sleep(CONFIG.requestDelayMs, signal);
            }
          }
        } catch (err) {
          if (err && err.name === 'AbortError') throw err;
          list.error = err && err.message ? err.message : 'Failed to read list';
        }

        list.foundCount = listFound;
        list.pages = pages;
        listsDone++;
        const pct = 5 + Math.round((listsDone / lists.length) * 45);
        onProgress(
          \`Scanned list \${listsDone}/\${lists.length}: \${list.name} (\${listFound} repos)\`,
          pct
        );
      });
    }

    onProgress('Scanning all starred repositories...', 52);
    const allStars = [];
    const seenStars = new Set();
    const visitedStarUrls = new Set();
    let nextStarsUrl = firstUrl;
    let starPages = 0;

    while (nextStarsUrl && !visitedStarUrls.has(nextStarsUrl) && starPages < CONFIG.maxPages) {
      visitedStarUrls.add(nextStarsUrl);
      starPages++;
      const resp = starPages === 1 ? firstResp : await fetchHtml(nextStarsUrl, signal);
      let repos = extractRepoCards(resp.doc, { isListPage: false });

      if (repos.length === 0) {
        const lazyUrls = getLazyFrameUrls(resp.doc, resp.finalUrl);
        for (const lazy of lazyUrls) {
          const lazyResp = await fetchHtml(lazy, signal);
          repos = extractRepoCards(lazyResp.doc, { isListPage: false });
          if (repos.length > 0) break;
        }
      }

      if (repos.length === 0) break;

      let addedThisPage = 0;
      for (const repo of repos) {
        const key = repo.fullName.toLowerCase();
        if (!seenStars.has(key)) {
          seenStars.add(key);
          allStars.push(repo);
          addedThisPage++;
        }
      }

      onProgress(
        \`Scanned stars page \${starPages} (\${allStars.length} repositories found)...\`,
        Math.min(96, 52 + starPages * 4)
      );

      if (addedThisPage === 0) break;
      const nextUrl = getNextPageUrl(resp.doc, resp.finalUrl);
      nextStarsUrl = nextUrl && !visitedStarUrls.has(nextUrl) ? nextUrl : null;
      if (nextStarsUrl) await sleep(CONFIG.requestDelayMs, signal);
    }

    const unlisted = allStars.filter((repo) => !listedSet.has(repo.fullName.toLowerCase()));
    return {
      username,
      scannedAt: Date.now(),
      totalStars: allStars.length,
      listCount: lists.length,
      listedCount: allStars.length - unlisted.length,
      listedKeys: Array.from(listedSet),
      unlisted,
      lists,
    };
  }
${
  config.mode === 'graphql'
    ? `
  function getStoredToken() {
    if (typeof GM_getValue === 'function') {
      return GM_getValue(CONFIG.tokenStorageKey, '');
    }
    return localStorage.getItem(CONFIG.tokenStorageKey) || '';
  }

  function setStoredToken(token) {
    if (typeof GM_setValue === 'function') {
      if (token) GM_setValue(CONFIG.tokenStorageKey, token);
      else GM_deleteValue(CONFIG.tokenStorageKey);
    } else {
      if (token) localStorage.setItem(CONFIG.tokenStorageKey, token);
      else localStorage.removeItem(CONFIG.tokenStorageKey);
    }
  }

  async function graphqlRequest(token, query, variables, signal) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: \`Bearer \${token}\`,
      },
      body: JSON.stringify({ query, variables }),
      signal,
    });
    if (res.status === 401) {
      throw new Error('GitHub token was rejected (401). Click "Change token" and verify scopes (read:user).');
    }
    if (!res.ok) {
      throw new Error(\`GraphQL request failed (HTTP \${res.status}).\`);
    }
    const json = await res.json();
    if (json.errors && json.errors.length) {
      throw new Error(json.errors.map((e) => e.message).join('; '));
    }
    return json.data;
  }

  async function scanViaGraphQL(signal, onProgress) {
    let token = getStoredToken();
    if (!token) {
      const entered = window.prompt(
        'Enter a GitHub Personal Access Token (classic with read:user, or fine-grained). Stored locally in Tampermonkey:'
      );
      if (!entered || !entered.trim()) {
        throw new Error('GraphQL scan cancelled — no token provided.');
      }
      token = entered.trim();
      setStoredToken(token);
    }

    onProgress('Fetching star lists via GraphQL...', 8);
    const lists = [];
    let listCursor = null;
    while (true) {
      const data = await graphqlRequest(
        token,
        \`query($cursor: String) {
          viewer {
            login
            lists(first: 100, after: $cursor) {
              pageInfo { hasNextPage endCursor }
              nodes { slug name }
            }
          }
        }\`,
        { cursor: listCursor },
        signal
      );
      const nodes = data.viewer.lists.nodes || [];
      for (const node of nodes) {
        const ls = node.slug.toLowerCase();
        const ln = node.name.toLowerCase();
        if (CONFIG.ignoredLists.includes(ls) || CONFIG.ignoredLists.includes(ln)) continue;
        lists.push({
          slug: node.slug,
          name: node.name,
          url: \`https://github.com/stars/\${data.viewer.login}/lists/\${node.slug}\`,
        });
      }
      if (!data.viewer.lists.pageInfo.hasNextPage) break;
      listCursor = data.viewer.lists.pageInfo.endCursor;
    }

    const listedSet = new Set();
    let listsDone = 0;
    if (lists.length > 0) {
      await runWithConcurrency(lists, CONFIG.concurrency, async (list) => {
        let itemCursor = null;
        while (true) {
          const data = await graphqlRequest(
            token,
            \`query($slug: String!, $cursor: String) {
              viewer {
                list(slug: $slug) {
                  items(first: 100, after: $cursor) {
                    pageInfo { hasNextPage endCursor }
                    nodes { ... on Repository { nameWithOwner } }
                  }
                }
              }
            }\`,
            { slug: list.slug, cursor: itemCursor },
            signal
          );
          const conn = data.viewer.list?.items;
          if (!conn) break;
          for (const item of conn.nodes || []) {
            if (item?.nameWithOwner) listedSet.add(item.nameWithOwner.toLowerCase());
          }
          if (!conn.pageInfo.hasNextPage) break;
          itemCursor = conn.pageInfo.endCursor;
        }
        listsDone++;
        onProgress(
          \`Scanned list \${listsDone}/\${lists.length}: \${list.name}\`,
          10 + Math.round((listsDone / lists.length) * 40)
        );
      });
    }

    onProgress('Fetching starred repositories via GraphQL...', 52);
    const allStars = [];
    let starCursor = null;
    let viewerLogin = '';
    while (true) {
      const data = await graphqlRequest(
        token,
        \`query($cursor: String) {
          viewer {
            login
            starredRepositories(first: 100, after: $cursor, orderBy: { field: STARRED_AT, direction: DESC }) {
              totalCount
              pageInfo { hasNextPage endCursor }
              edges {
                starredAt
                node {
                  nameWithOwner
                  url
                  description
                  stargazerCount
                  pushedAt
                  isFork
                  isArchived
                  primaryLanguage { name }
                }
              }
            }
          }
        }\`,
        { cursor: starCursor },
        signal
      );
      viewerLogin = data.viewer.login;
      const conn = data.viewer.starredRepositories;
      for (const edge of conn.edges || []) {
        const n = edge.node;
        allStars.push({
          fullName: n.nameWithOwner,
          url: n.url,
          description: n.description || '',
          language: n.primaryLanguage ? n.primaryLanguage.name : '',
          stars: n.stargazerCount || 0,
          updatedAt: n.pushedAt || edge.starredAt || '',
          isFork: Boolean(n.isFork),
          isArchived: Boolean(n.isArchived),
        });
      }
      const pct = conn.totalCount
        ? Math.min(98, 52 + Math.round((allStars.length / conn.totalCount) * 46))
        : 80;
      onProgress(\`Fetched \${allStars.length}/\${conn.totalCount || '?'} stars...\`, pct);
      if (!conn.pageInfo.hasNextPage) break;
      starCursor = conn.pageInfo.endCursor;
    }

    const unlisted = allStars.filter((repo) => !listedSet.has(repo.fullName.toLowerCase()));
    return {
      username: viewerLogin || getLoggedInUser(),
      scannedAt: Date.now(),
      totalStars: allStars.length,
      listCount: lists.length,
      listedCount: allStars.length - unlisted.length,
      listedKeys: Array.from(listedSet),
      unlisted,
      lists,
    };
  }
`
    : ''
}
  function getFilteredRepos() {
    if (!state.results) return [];
    const q = state.search.trim().toLowerCase();
    let list = state.results.unlisted.filter((repo) => {
      if (state.hideForks && repo.isFork) return false;
      if (state.hideArchived && repo.isArchived) return false;
      if (state.language !== 'ALL') {
        const repoLang = repo.language || 'Unknown';
        if (repoLang !== state.language) return false;
      }
      if (q) {
        const hay = \`\${repo.fullName} \${repo.description} \${repo.language}\`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === 'stars') {
      list = [...list].sort((a, b) => (b.stars || 0) - (a.stars || 0));
    } else if (state.sort === 'name') {
      list = [...list].sort((a, b) => a.fullName.localeCompare(b.fullName));
    } else if (state.sort === 'updated') {
      list = [...list].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    }
    return list;
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportResults(format) {
    const repos = getFilteredRepos();
    const user = (state.results && state.results.username) || 'github';
    if (format === 'json') {
      downloadFile(\`\${user}-unlisted-stars.json\`, JSON.stringify(repos, null, 2), 'application/json');
    } else if (format === 'csv') {
      const esc = (v) => \`"\${String(v ?? '').replace(/"/g, '""')}"\`;
      const rows = [['repo', 'url', 'language', 'stars', 'updatedAt', 'description']];
      for (const r of repos) {
        rows.push([r.fullName, r.url, r.language, r.stars, r.updatedAt, r.description]);
      }
      downloadFile(
        \`\${user}-unlisted-stars.csv\`,
        rows.map((row) => row.map(esc).join(',')).join('\\n'),
        'text/csv'
      );
    } else if (format === 'markdown') {
      const lines = [
        \`# Unlisted GitHub Stars (@\${user})\`,
        '',
        \`Total unlisted: \${repos.length}\`,
        '',
        ...repos.map((r) => {
          const lang = r.language ? \` (\${r.language})\` : '';
          const desc = r.description ? \` — \${r.description}\` : '';
          return \`- [\${r.fullName}](\${r.url})\${lang}\${desc}\`;
        }),
      ];
      downloadFile(\`\${user}-unlisted-stars.md\`, lines.join('\\n'), 'text/markdown');
    } else if (format === 'urls') {
      downloadFile(
        \`\${user}-unlisted-stars.txt\`,
        repos.map((r) => r.url).join('\\n'),
        'text/plain'
      );
    }
  }

  function applyInlineFilter(active) {
    state.inlineFilterActive = active;
    const oldBanner = document.getElementById('gus-inline-banner');
    if (oldBanner) oldBanner.remove();

    const cards = Array.from(
      document.querySelectorAll('#user-starred-repos .col-12.d-block, #user-starred-repos .border-bottom, #user-starred-repos li')
    );
    if (!active || !state.results) {
      for (const card of cards) {
        card.classList.remove('gus-inline-hidden', 'gus-inline-listed-dim');
      }
      return;
    }

    const listed = new Set(state.results.listedKeys || []);
    let hiddenCount = 0;
    let shownCount = 0;

    for (const card of cards) {
      const a = card.querySelector('h3 a[href], h2 a[href], a[data-hovercard-type="repository"][href], a[itemprop="name codeRepository"][href]');
      const fullName = a ? parseRepoPath(a.getAttribute('href')) : null;
      if (!fullName) continue;
      if (listed.has(fullName.toLowerCase())) {
        card.classList.add('gus-inline-hidden');
        hiddenCount++;
      } else {
        card.classList.remove('gus-inline-hidden');
        shownCount++;
      }
    }

    const container = document.querySelector('#user-starred-repos');
    if (container && container.parentElement) {
      const banner = el('div', { id: 'gus-inline-banner', className: 'gus-inline-banner' }, [
        el('span', {
          text: \`Showing \${shownCount} unlisted repositories on this page (\${hiddenCount} already in lists hidden).\`,
        }),
        el('div', { className: 'gus-row' }, [
          el('button', {
            className: 'gus-btn',
            type: 'button',
            text: 'Open Full Drawer',
            onClick: () => openDrawer(false),
          }),
          el('button', {
            className: 'gus-btn',
            type: 'button',
            text: 'Show All',
            onClick: () => {
              applyInlineFilter(false);
              updateButtons();
            },
          }),
        ]),
      ]);
      container.parentElement.insertBefore(banner, container);
    }
  }

  function updateButtons() {
    const count = state.results ? state.results.unlisted.length : null;
    for (const btn of document.querySelectorAll('[data-gus-trigger="true"]')) {
      const labelEl = btn.querySelector('.gus-btn-count');
      if (labelEl) {
        labelEl.textContent = state.scanning
          ? '...'
          : count !== null
            ? String(count)
            : '';
      }
    }
  }

  async function startScan(forceRefresh = false) {
    const ctx = getPageContext();
    const username = CONFIG.usernameOverride || ctx.username || getLoggedInUser();
    if (!username) {
      state.errorText = 'Could not detect your GitHub username. Please sign in or set usernameOverride in the script.';
      renderDrawer();
      return;
    }

    if (!forceRefresh) {
      const cached = loadCache(username);
      if (cached) {
        state.results = cached;
        state.errorText = '';
        updateButtons();
        renderDrawer();
        return;
      }
    }

    if (state.abortController) state.abortController.abort();
    state.abortController = new AbortController();
    state.scanning = true;
    state.errorText = '';
    state.statusText = 'Starting scan...';
    state.progressPct = 4;
    updateButtons();
    renderDrawer();

    try {
      const onProgress = (text, pct) => {
        state.statusText = text;
        state.progressPct = pct;
        renderDrawer();
      };

      const data =${
        config.mode === 'graphql'
          ? `
        CONFIG.mode === 'graphql'
          ? await scanViaGraphQL(state.abortController.signal, onProgress)
          : await scanViaSession(username, state.abortController.signal, onProgress);`
          : `
        await scanViaSession(username, state.abortController.signal, onProgress);`
      }

      state.results = data;
      saveCache(username, data);
      state.statusText = \`Found \${data.unlisted.length} unlisted out of \${data.totalStars} stars.\`;
      state.progressPct = 100;
      if (state.inlineFilterActive) applyInlineFilter(true);
    } catch (err) {
      if (err && err.name === 'AbortError') {
        state.statusText = 'Scan cancelled.';
      } else {
        state.errorText = err && err.message ? err.message : 'Unexpected error while scanning stars.';
      }
    } finally {
      state.scanning = false;
      state.abortController = null;
      updateButtons();
      renderDrawer();
    }
  }

  function closeDrawer() {
    const existing = document.getElementById('gus-backdrop');
    if (existing) existing.remove();
    document.removeEventListener('keydown', onEscape);
  }

  function onEscape(e) {
    if (e.key === 'Escape') closeDrawer();
  }

  function renderDrawer() {
    const existing = document.getElementById('gus-backdrop');
    if (!existing) return;

    const prevScroll = existing.querySelector('.gus-list')?.scrollTop || 0;
    const activeTag = document.activeElement?.getAttribute('data-gus-focus');
    const dark = isDarkMode();
    const filtered = getFilteredRepos();

    const languages = new Set();
    if (state.results) {
      for (const r of state.results.unlisted) {
        languages.add(r.language || 'Unknown');
      }
    }
    const sortedLangs = Array.from(languages).sort((a, b) => a.localeCompare(b));

    const headerMeta = state.scanning
      ? state.statusText
      : state.results
        ? \`\${state.results.unlisted.length} unlisted · \${state.results.listedCount} in \${state.results.listCount} lists · \${state.results.totalStars} total stars\`
        : 'Ready to scan your GitHub stars';

    const headerActions = el('div', { className: 'gus-row' }, [
      ${
        config.mode === 'graphql'
          ? `el('button', {
        className: 'gus-btn',
        type: 'button',
        text: 'Change token',
        onClick: () => {
          const next = window.prompt('Enter new GitHub token (leave blank to clear):', '');
          if (next === null) return;
          setStoredToken(next.trim());
          if (next.trim()) startScan(true);
        },
      }),`
          : ''
      }
      state.scanning
        ? el('button', {
            className: 'gus-btn',
            type: 'button',
            text: 'Cancel',
            onClick: () => state.abortController && state.abortController.abort(),
          })
        : el('button', {
            className: 'gus-btn',
            type: 'button',
            text: 'Re-scan',
            onClick: () => startScan(true),
          }),
      el('button', {
        className: 'gus-btn',
        type: 'button',
        text: 'Close',
        onClick: closeDrawer,
      }),
    ]);

    const searchInput = el('input', {
      className: 'gus-input',
      type: 'search',
      placeholder: 'Search name, description, or language...',
      value: state.search,
      'data-gus-focus': 'search',
      onInput: (e) => {
        state.search = e.target.value;
        renderDrawer();
      },
    });

    const langSelect = el(
      'select',
      {
        className: 'gus-select',
        'data-gus-focus': 'lang',
        onChange: (e) => {
          state.language = e.target.value;
          renderDrawer();
        },
      },
      [
        el('option', { value: 'ALL', text: 'All languages', selected: state.language === 'ALL' }),
        ...sortedLangs.map((lang) =>
          el('option', { value: lang, text: lang, selected: state.language === lang })
        ),
      ]
    );

    const sortSelect = el(
      'select',
      {
        className: 'gus-select',
        'data-gus-focus': 'sort',
        onChange: (e) => {
          state.sort = e.target.value;
          renderDrawer();
        },
      },
      [
        el('option', { value: 'order', text: 'Sort: Star order', selected: state.sort === 'order' }),
        el('option', { value: 'stars', text: 'Sort: Most stars', selected: state.sort === 'stars' }),
        el('option', { value: 'updated', text: 'Sort: Recently updated', selected: state.sort === 'updated' }),
        el('option', { value: 'name', text: 'Sort: Name A–Z', selected: state.sort === 'name' }),
      ]
    );

    const inlineToggle = el('button', {
      className: \`gus-btn \${state.inlineFilterActive ? 'gus-btn-primary' : ''}\`,
      type: 'button',
      text: state.inlineFilterActive ? 'Inline filter: On' : 'Hide listed on page',
      onClick: () => {
        applyInlineFilter(!state.inlineFilterActive);
        renderDrawer();
      },
    });

    const listBreakdownToggle = state.results && state.results.lists && state.results.lists.length > 0
      ? el('button', {
          className: \`gus-btn \${state.showListBreakdown ? 'gus-btn-primary' : ''}\`,
          type: 'button',
          text: state.showListBreakdown ? 'Back to repos' : \`Lists (\${state.results.lists.length})\`,
          onClick: () => {
            state.showListBreakdown = !state.showListBreakdown;
            renderDrawer();
          },
        })
      : null;

    const zeroListedWarning =
      state.results && state.results.listCount > 0 && state.results.listedCount === 0
        ? el('div', {
            style: {
              padding: '10px 20px',
              borderBottom: '1px solid rgba(207, 34, 46, 0.25)',
              background: 'rgba(207, 34, 46, 0.08)',
              fontSize: '12px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            },
          }, [
            el('span', {
              text: '0 repositories were read from your lists. Check the list breakdown or try GraphQL Token mode.',
            }),
            el('button', {
              className: 'gus-btn',
              type: 'button',
              text: 'Copy diagnostics',
              onClick: async (e) => {
                const btn = e.currentTarget;
                const diag = {
                  version: '1.5.0',
                  totalStars: state.results.totalStars,
                  listCount: state.results.listCount,
                  listedCount: state.results.listedCount,
                  lists: state.results.lists.map((l) => ({
                    name: l.name,
                    slug: l.slug,
                    foundCount: l.foundCount ?? null,
                    pages: l.pages ?? null,
                    status: l.status ?? null,
                    sourceHint: l.sourceHint || '',
                    error: l.error || '',
                  })),
                };
                try {
                  await navigator.clipboard.writeText(JSON.stringify(diag, null, 2));
                  btn.textContent = 'Copied';
                  setTimeout(() => { btn.textContent = 'Copy diagnostics'; }, 1400);
                } catch {
                  btn.textContent = 'Failed';
                }
              },
            }),
          ])
        : null;

    const listBody = el('ul', { className: 'gus-list' });
    if (state.showListBreakdown && state.results && state.results.lists) {
      for (const list of state.results.lists) {
        const meta = [
          typeof list.foundCount === 'number' ? \`\${list.foundCount} repos\` : 'count n/a',
          list.pages ? \`\${list.pages} \${list.pages === 1 ? 'page' : 'pages'}\` : null,
          list.status ? \`HTTP \${list.status}\` : null,
          list.sourceHint || null,
          list.error || null,
        ].filter(Boolean).join(' · ');

        listBody.appendChild(
          el('li', { className: 'gus-item' }, [
            el('div', { style: { minWidth: 0, flex: 1 } }, [
              el('a', {
                className: 'gus-repo-link',
                href: list.url,
                target: '_blank',
                rel: 'noopener noreferrer',
                text: list.name,
              }),
              el('div', { className: 'gus-submeta', text: meta }),
            ]),
          ])
        );
      }
    } else if (state.errorText) {
      listBody.appendChild(
        el('li', { className: 'gus-empty', style: { color: '#cf222e' }, text: state.errorText })
      );
    } else if (state.scanning && !state.results) {
      listBody.appendChild(
        el('li', { className: 'gus-empty', text: state.statusText || 'Scanning GitHub stars...' })
      );
    } else if (state.results && filtered.length === 0) {
      listBody.appendChild(
        el('li', {
          className: 'gus-empty',
          text:
            state.results.unlisted.length === 0
              ? 'All starred repositories are organized into lists.'
              : 'No unlisted repositories match the current filters.',
        })
      );
    } else if (state.results) {
      for (const repo of filtered) {
        const metaParts = [];
        if (repo.language) metaParts.push(repo.language);
        if (repo.stars) metaParts.push(\`\${repo.stars.toLocaleString()} stars\`);
        if (repo.isFork) metaParts.push('Fork');
        if (repo.isArchived) metaParts.push('Archived');

        listBody.appendChild(
          el('li', { className: 'gus-item' }, [
            el('div', { style: { minWidth: 0, flex: 1 } }, [
              el('a', {
                className: 'gus-repo-link',
                href: repo.url,
                target: '_blank',
                rel: 'noopener noreferrer',
                text: repo.fullName,
              }),
              repo.description ? el('p', { className: 'gus-desc', text: repo.description }) : null,
              metaParts.length
                ? el('div', { className: 'gus-submeta', text: metaParts.join(' · ') })
                : null,
            ]),
            el('div', { className: 'gus-row', style: { flexShrink: 0 } }, [
              el('button', {
                className: 'gus-btn',
                type: 'button',
                text: 'Copy',
                onClick: async (e) => {
                  const btn = e.currentTarget;
                  try {
                    await navigator.clipboard.writeText(repo.fullName);
                    btn.textContent = 'Copied';
                    setTimeout(() => {
                      btn.textContent = 'Copy';
                    }, 1200);
                  } catch {
                    btn.textContent = 'Failed';
                  }
                },
              }),
            ]),
          ])
        );
      }
    }

    const exportButtons = CONFIG.exportFormats.map((fmt) =>
      el('button', {
        className: 'gus-btn',
        type: 'button',
        text: fmt === 'urls' ? 'Export URLs' : \`Export \${fmt.toUpperCase()}\`,
        disabled: !state.results || filtered.length === 0,
        onClick: () => exportResults(fmt),
      })
    );

    const drawer = el('div', { className: 'gus-drawer', 'data-dark': String(dark), role: 'dialog', 'aria-label': 'Unlisted GitHub Stars' }, [
      el('div', { className: 'gus-header' }, [
        el('div', {}, [
          el('h2', { className: 'gus-title', text: 'Unlisted Stars' }),
          el('div', { className: 'gus-meta', text: headerMeta }),
        ]),
        headerActions,
      ]),
      state.scanning
        ? el('div', { className: 'gus-progress-track' }, [
            el('div', { className: 'gus-progress-bar', style: { width: \`\${state.progressPct}%\` } }),
          ])
        : null,
      zeroListedWarning,
      el('div', { className: 'gus-controls' }, [
        el('div', { className: 'gus-row' }, [searchInput, langSelect, sortSelect]),
        el('div', { className: 'gus-row' }, [
          inlineToggle,
          listBreakdownToggle,
          el('label', { className: 'gus-row', style: { fontSize: '12px', cursor: 'pointer' } }, [
            el('input', {
              type: 'checkbox',
              checked: state.hideForks,
              onChange: (e) => {
                state.hideForks = e.target.checked;
                renderDrawer();
              },
            }),
            'Hide forks',
          ]),
          el('label', { className: 'gus-row', style: { fontSize: '12px', cursor: 'pointer' } }, [
            el('input', {
              type: 'checkbox',
              checked: state.hideArchived,
              onChange: (e) => {
                state.hideArchived = e.target.checked;
                renderDrawer();
              },
            }),
            'Hide archived',
          ]),
        ]),
      ]),
      listBody,
      el('div', { className: 'gus-footer' }, [
        el('div', {
          className: 'gus-meta',
          text: state.results ? \`Showing \${filtered.length} of \${state.results.unlisted.length} unlisted\` : '',
        }),
        el('div', { className: 'gus-row' }, exportButtons),
      ]),
    ]);

    existing.replaceChildren(drawer);
    listBody.scrollTop = prevScroll;

    if (activeTag) {
      const toFocus = drawer.querySelector(\`[data-gus-focus="\${activeTag}"]\`);
      if (toFocus) {
        toFocus.focus();
        if (activeTag === 'search' && typeof toFocus.setSelectionRange === 'function') {
          const len = toFocus.value.length;
          toFocus.setSelectionRange(len, len);
        }
      }
    }
  }

  function openDrawer(forceInlineIfConfigured = true) {
    if (forceInlineIfConfigured && CONFIG.defaultAction === 'inline' && state.results) {
      applyInlineFilter(!state.inlineFilterActive);
      return;
    }

    if (!document.getElementById('gus-backdrop')) {
      const backdrop = el('div', {
        id: 'gus-backdrop',
        className: 'gus-backdrop',
        onClick: (e) => {
          if (e.target === backdrop) closeDrawer();
        },
      });
      document.body.appendChild(backdrop);
      document.addEventListener('keydown', onEscape);
    }

    renderDrawer();
    if (!state.results && !state.scanning) {
      startScan(false);
    }
  }

  function createTriggerButton(isFab) {
    return el(
      'button',
      {
        type: 'button',
        className: isFab ? 'gus-btn gus-btn-primary gus-fab' : 'gus-btn',
        'data-gus-trigger': 'true',
        onClick: () => openDrawer(true),
      },
      [
        el('span', { text: 'Unlisted Stars' }),
        el('span', { className: 'gus-btn-count', text: state.results ? String(state.results.unlisted.length) : '' }),
      ]
    );
  }

  function mountButtons() {
    const ctx = getPageContext();
    const existingToolbar = document.getElementById('gus-toolbar-btn');
    const existingFab = document.getElementById('gus-fab-btn');

    if (!ctx.isStarsPage) {
      if (existingToolbar) existingToolbar.remove();
      if (existingFab) existingFab.remove();
      return;
    }

    injectStyles();

    const wantToolbar = CONFIG.buttonPlacement === 'toolbar' || CONFIG.buttonPlacement === 'both';
    const wantFab = CONFIG.buttonPlacement === 'floating' || CONFIG.buttonPlacement === 'both';

    if (wantToolbar && !existingToolbar) {
      const anchor =
        document.querySelector('a[href$="/lists/new"], button[data-ga-click*="create list"]') ||
        document.querySelector('#user-starred-repos')?.previousElementSibling ||
        document.querySelector('.subnav-links');
      if (anchor && anchor.parentElement) {
        const btn = createTriggerButton(false);
        btn.id = 'gus-toolbar-btn';
        anchor.parentElement.appendChild(btn);
      }
    }

    if (wantFab && !existingFab) {
      const fab = createTriggerButton(true);
      fab.id = 'gus-fab-btn';
      document.body.appendChild(fab);
    }

    updateButtons();
  }

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Find Unlisted GitHub Stars', () => openDrawer(false));
    GM_registerMenuCommand('Re-scan Unlisted GitHub Stars', () => {
      openDrawer(false);
      startScan(true);
    });
  }

  // Handle initial load and GitHub Turbo/SPA navigation
  mountButtons();
  document.addEventListener('turbo:load', mountButtons);
  document.addEventListener('pjax:end', mountButtons);
  window.addEventListener('popstate', mountButtons);

  const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      setTimeout(mountButtons, 150);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();
`;
}
