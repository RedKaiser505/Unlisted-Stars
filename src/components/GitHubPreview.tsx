import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, RotateCcw, Search, Star, X } from 'lucide-react';
import { SAMPLE_LISTS, SAMPLE_REPOS, SampleRepo } from '../data/sampleRepos';
import { ExportFormat, ScriptConfig } from '../lib/generateUserscript';

interface GitHubPreviewProps {
  config: ScriptConfig;
}

function triggerDownload(filename: string, content: string, mime: string) {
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

export const GitHubPreview: React.FC<GitHubPreviewProps> = ({ config }) => {
  const [repos, setRepos] = useState<SampleRepo[]>(SAMPLE_REPOS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inlineFilter, setInlineFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('ALL');
  const [sort, setSort] = useState<'order' | 'stars' | 'name'>('order');
  const [hideForks, setHideForks] = useState(config.hideForksByDefault);
  const [hideArchived, setHideArchived] = useState(config.hideArchivedByDefault);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [previewDark, setPreviewDark] = useState(false);

  const ignoredSet = useMemo(
    () =>
      new Set(
        config.ignoredLists
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      ),
    [config.ignoredLists]
  );

  const isRepoListed = (repo: SampleRepo) =>
    repo.inLists.some((l) => !ignoredSet.has(l.toLowerCase()));

  const unlistedRepos = useMemo(
    () => repos.filter((r) => !isRepoListed(r)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [repos, ignoredSet]
  );

  const languages = useMemo(() => {
    const set = new Set<string>();
    unlistedRepos.forEach((r) => set.add(r.language || 'Unknown'));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [unlistedRepos]);

  const filteredUnlisted = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = unlistedRepos.filter((r) => {
      if (hideForks && r.isFork) return false;
      if (hideArchived && r.isArchived) return false;
      if (language !== 'ALL' && (r.language || 'Unknown') !== language) return false;
      if (q && !`${r.fullName} ${r.description} ${r.language}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (sort === 'stars') list = [...list].sort((a, b) => b.stars - a.stars);
    if (sort === 'name') list = [...list].sort((a, b) => a.fullName.localeCompare(b.fullName));
    return list;
  }, [unlistedRepos, search, language, sort, hideForks, hideArchived]);

  const visibleOnPage = useMemo(
    () => (inlineFilter ? repos.filter((r) => !isRepoListed(r)) : repos),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [repos, inlineFilter, ignoredSet]
  );

  const assignToList = (repoId: number, listName: string) => {
    setRepos((prev) =>
      prev.map((r) => {
        if (r.id !== repoId) return r;
        const nextLists = r.inLists.includes(listName)
          ? r.inLists.filter((l) => l !== listName)
          : [...r.inLists, listName];
        return { ...r, inLists: nextLists };
      })
    );
  };

  const handleCopyName = async (repo: SampleRepo) => {
    try {
      await navigator.clipboard.writeText(repo.fullName);
    } catch {
      // ignore clipboard errors in restricted frames
    }
    setCopiedId(repo.id);
    setTimeout(() => setCopiedId((curr) => (curr === repo.id ? null : curr)), 1200);
  };

  const handleExport = (fmt: ExportFormat) => {
    if (fmt === 'json') {
      triggerDownload(
        'sample-unlisted-stars.json',
        JSON.stringify(filteredUnlisted, null, 2),
        'application/json'
      );
    } else if (fmt === 'csv') {
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const rows = [
        ['repo', 'url', 'language', 'stars', 'description'],
        ...filteredUnlisted.map((r) => [r.fullName, r.url, r.language, r.stars, r.description]),
      ];
      triggerDownload(
        'sample-unlisted-stars.csv',
        rows.map((r) => r.map(esc).join(',')).join('\n'),
        'text/csv'
      );
    } else if (fmt === 'markdown') {
      const lines = [
        '# Unlisted GitHub Stars (Preview)',
        '',
        ...filteredUnlisted.map(
          (r) => `- [${r.fullName}](${r.url}) (${r.language}) — ${r.description}`
        ),
      ];
      triggerDownload('sample-unlisted-stars.md', lines.join('\n'), 'text/markdown');
    } else {
      triggerDownload(
        'sample-unlisted-stars.txt',
        filteredUnlisted.map((r) => r.url).join('\n'),
        'text/plain'
      );
    }
  };

  const handleResetSample = () => {
    setRepos(SAMPLE_REPOS);
    setInlineFilter(false);
    setSearch('');
    setLanguage('ALL');
    setSort('order');
  };

  const showToolbarBtn = config.buttonPlacement === 'toolbar' || config.buttonPlacement === 'both';
  const showFabBtn = config.buttonPlacement === 'floating' || config.buttonPlacement === 'both';

  const onTriggerClick = () => {
    if (config.defaultAction === 'inline') {
      setInlineFilter((v) => !v);
    } else {
      setDrawerOpen(true);
    }
  };

  return (
    <section id="preview" className="scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#1f2328]">
            Interactive Preview on GitHub Stars
          </h2>
          <p className="mt-1 text-sm text-[#57606a]">
            Interactive simulation with sample repositories. Click Unlisted Stars, filter inline, or assign repos to lists to see how the script responds.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-[#d0d7de] bg-[#f6f8fa] p-1">
            <button
              type="button"
              onClick={() => setPreviewDark(false)}
              className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !previewDark
                  ? 'bg-white text-[#1f2328] border border-[#d0d7de]'
                  : 'text-[#57606a] hover:text-[#1f2328]'
              }`}
            >
              Light
            </button>
            <button
              type="button"
              onClick={() => setPreviewDark(true)}
              className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                previewDark
                  ? 'bg-[#21262d] text-[#e6edf3] border border-[#30363d]'
                  : 'text-[#57606a] hover:text-[#1f2328]'
              }`}
            >
              Dark
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetSample}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d0d7de] bg-white px-3 text-xs font-medium text-[#1f2328] transition-colors hover:bg-[#f6f8fa] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset sample
          </button>
        </div>
      </div>

      {/* Simulated Browser Window */}
      <div
        className={`relative overflow-hidden rounded-xl border ${
          previewDark
            ? 'border-[#30363d] bg-[#0d1117] text-[#e6edf3]'
            : 'border-[#d0d7de] bg-white text-[#1f2328]'
        }`}
      >
        {/* Browser Address Bar */}
        <div
          className={`flex items-center justify-between gap-4 border-b px-4 py-2.5 text-xs ${
            previewDark
              ? 'border-[#30363d] bg-[#161b22] text-[#8b949e]'
              : 'border-[#e5e9ef] bg-[#f6f8fa] text-[#57606a]'
          }`}
        >
          <span className="font-mono truncate">https://github.com/your-username?tab=stars</span>
          <span className="tabular-nums whitespace-nowrap shrink-0">
            {unlistedRepos.length} unlisted · {repos.length - unlistedRepos.length} in lists · {repos.length} total
          </span>
        </div>

        {/* Mocked GitHub Stars Header */}
        <div className="p-5 sm:p-6">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-b pb-4 ${
              previewDark ? 'border-[#30363d]' : 'border-[#e5e9ef]'
            }`}
          >
            <div>
              <h3 className="text-base font-semibold">Stars</h3>
              <div
                className={`mt-1 flex flex-wrap items-center gap-2 text-xs ${
                  previewDark ? 'text-[#8b949e]' : 'text-[#57606a]'
                }`}
              >
                <span>Lists: {SAMPLE_LISTS.join(' · ')}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setInlineFilter((v) => !v)}
                className={`inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  inlineFilter
                    ? 'border-[#0969da] bg-[#0969da] text-white'
                    : previewDark
                      ? 'border-[#30363d] bg-[#21262d] text-[#e6edf3] hover:bg-[#30363d]'
                      : 'border-[#d0d7de] bg-[#f6f8fa] text-[#24292f] hover:bg-[#eaeef2]'
                }`}
              >
                {inlineFilter ? 'Showing unlisted only' : 'Hide listed inline'}
              </button>

              {showToolbarBtn && (
                <button
                  type="button"
                  onClick={onTriggerClick}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    previewDark
                      ? 'border-[#30363d] bg-[#21262d] text-[#e6edf3] hover:bg-[#30363d]'
                      : 'border-[#d0d7de] bg-[#f6f8fa] text-[#24292f] hover:bg-[#eaeef2]'
                  }`}
                >
                  <span>Unlisted Stars</span>
                  <span className="tabular-nums opacity-75">{unlistedRepos.length}</span>
                </button>
              )}
            </div>
          </div>

          {inlineFilter && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#0969da]/30 bg-[#0969da]/8 px-3.5 py-2.5 text-xs">
              <span className="tabular-nums">
                Showing {visibleOnPage.length} unlisted repositories on this page (
                {repos.length - visibleOnPage.length} already in lists hidden).
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="font-medium text-[#0969da] hover:underline whitespace-nowrap shrink-0"
                >
                  Open drawer
                </button>
                <button
                  type="button"
                  onClick={() => setInlineFilter(false)}
                  className="font-medium hover:underline whitespace-nowrap shrink-0"
                >
                  Show all
                </button>
              </div>
            </div>
          )}

          {/* Repository List */}
          <ul
            className={`mt-2 divide-y ${
              previewDark ? 'divide-[#21262d]' : 'divide-[#e5e9ef]'
            }`}
          >
            {visibleOnPage.map((repo) => {
              const listed = isRepoListed(repo);
              return (
                <li
                  key={repo.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-start"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`text-sm font-semibold hover:underline ${
                          previewDark ? 'text-[#58a6ff]' : 'text-[#0969da]'
                        }`}
                      >
                        {repo.fullName}
                      </a>
                      {!listed && (
                        <span
                          className={`text-xs ${
                            previewDark ? 'text-[#d29922]' : 'text-[#9a6700]'
                          }`}
                        >
                          · Not in any list
                        </span>
                      )}
                      {listed && (
                        <span
                          className={`text-xs ${
                            previewDark ? 'text-[#8b949e]' : 'text-[#57606a]'
                          }`}
                        >
                          · In {repo.inLists.join(', ')}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        previewDark ? 'text-[#8b949e]' : 'text-[#57606a]'
                      }`}
                    >
                      {repo.description}
                    </p>
                    <div
                      className={`mt-1.5 flex flex-wrap items-center gap-2 text-xs tabular-nums ${
                        previewDark ? 'text-[#8b949e]' : 'text-[#656d76]'
                      }`}
                    >
                      <span>{repo.language}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3" />
                        {repo.stars.toLocaleString()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{repo.updatedLabel}</span>
                      {repo.isFork && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Fork</span>
                        </>
                      )}
                      {repo.isArchived && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Archived</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Quick List Assignment to test live state */}
                  <div className="shrink-0">
                    <label htmlFor={`list-assign-${repo.id}`} className="sr-only">
                      Assign {repo.fullName} to list
                    </label>
                    <select
                      id={`list-assign-${repo.id}`}
                      value=""
                      onChange={(e) => {
                        if (e.target.value) assignToList(repo.id, e.target.value);
                      }}
                      className={`h-8 rounded-md border px-2.5 text-xs ${
                        previewDark
                          ? 'border-[#30363d] bg-[#21262d] text-[#e6edf3]'
                          : 'border-[#d0d7de] bg-[#f6f8fa] text-[#24292f]'
                      }`}
                    >
                      <option value="">{listed ? 'Edit lists...' : 'Add to list...'}</option>
                      {SAMPLE_LISTS.map((listName) => (
                        <option key={listName} value={listName}>
                          {repo.inLists.includes(listName) ? `Remove: ${listName}` : `Add: ${listName}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Simulated Floating Button */}
        {showFabBtn && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="absolute right-5 bottom-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#0969da] px-4 text-xs font-medium text-white shadow-lg transition-colors hover:bg-[#0860ca] whitespace-nowrap shrink-0"
          >
            <span>Unlisted Stars</span>
            <span className="tabular-nums opacity-85">{unlistedRepos.length}</span>
          </button>
        )}

        {/* Simulated Injected Drawer */}
        {drawerOpen && (
          <div
            className="absolute inset-0 z-20 flex justify-end bg-[#0f172a]/45"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-label="Unlisted Stars Drawer Preview"
              className={`flex h-full w-full max-w-[540px] flex-col shadow-2xl ${
                previewDark
                  ? 'border-l border-[#30363d] bg-[#0d1117] text-[#e6edf3]'
                  : 'border-l border-[#d0d7de] bg-white text-[#1f2328]'
              }`}
            >
              <div
                className={`flex items-center justify-between gap-3 border-b px-5 py-3.5 ${
                  previewDark ? 'border-[#30363d]' : 'border-[#e5e9ef]'
                }`}
              >
                <div>
                  <h4 className="text-sm font-semibold">Unlisted Stars</h4>
                  <div
                    className={`mt-0.5 text-xs tabular-nums ${
                      previewDark ? 'text-[#8b949e]' : 'text-[#57606a]'
                    }`}
                  >
                    {unlistedRepos.length} unlisted · {repos.length - unlistedRepos.length} in lists · {repos.length} total stars
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                    previewDark
                      ? 'border-[#30363d] bg-[#21262d] hover:bg-[#30363d]'
                      : 'border-[#d0d7de] bg-[#f6f8fa] hover:bg-[#eaeef2]'
                  }`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div
                className={`space-y-2.5 border-b px-5 py-3 ${
                  previewDark ? 'border-[#30363d]' : 'border-[#e5e9ef]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search
                      className={`pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 ${
                        previewDark ? 'text-[#8b949e]' : 'text-[#656d76]'
                      }`}
                    />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter unlisted repos..."
                      className={`h-8 w-full rounded-md border pl-8 pr-2.5 text-xs ${
                        previewDark
                          ? 'border-[#30363d] bg-[#0d1117] text-[#e6edf3] placeholder-[#6e7681]'
                          : 'border-[#d0d7de] bg-white text-[#1f2328] placeholder-[#8b949e]'
                      }`}
                    />
                  </div>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    aria-label="Filter by language"
                    className={`h-8 rounded-md border px-2 text-xs ${
                      previewDark
                        ? 'border-[#30363d] bg-[#0d1117] text-[#e6edf3]'
                        : 'border-[#d0d7de] bg-white text-[#1f2328]'
                    }`}
                  >
                    <option value="ALL">All languages</option>
                    {languages.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as 'order' | 'stars' | 'name')}
                    aria-label="Sort unlisted repositories"
                    className={`h-8 rounded-md border px-2 text-xs ${
                      previewDark
                        ? 'border-[#30363d] bg-[#0d1117] text-[#e6edf3]'
                        : 'border-[#d0d7de] bg-white text-[#1f2328]'
                    }`}
                  >
                    <option value="order">Star order</option>
                    <option value="stars">Most stars</option>
                    <option value="name">Name A–Z</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={hideForks}
                      onChange={(e) => setHideForks(e.target.checked)}
                      className="accent-[#0969da]"
                    />
                    Hide forks
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={hideArchived}
                      onChange={(e) => setHideArchived(e.target.checked)}
                      className="accent-[#0969da]"
                    />
                    Hide archived
                  </label>
                </div>
              </div>

              <ul
                className={`flex-1 divide-y overflow-y-auto ${
                  previewDark ? 'divide-[#21262d]' : 'divide-[#e5e9ef]'
                }`}
              >
                {filteredUnlisted.length === 0 ? (
                  <li
                    className={`px-5 py-10 text-center text-xs ${
                      previewDark ? 'text-[#8b949e]' : 'text-[#57606a]'
                    }`}
                  >
                    No unlisted repositories match your current filters.
                  </li>
                ) : (
                  filteredUnlisted.map((repo) => (
                    <li
                      key={repo.id}
                      className="flex items-start justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <a
                          href={repo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline ${
                            previewDark ? 'text-[#58a6ff]' : 'text-[#0969da]'
                          }`}
                        >
                          {repo.fullName}
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </a>
                        <p
                          className={`mt-1 text-xs leading-relaxed ${
                            previewDark ? 'text-[#8b949e]' : 'text-[#57606a]'
                          }`}
                        >
                          {repo.description}
                        </p>
                        <div
                          className={`mt-1 text-[11px] tabular-nums ${
                            previewDark ? 'text-[#8b949e]' : 'text-[#656d76]'
                          }`}
                        >
                          {repo.language} · {repo.stars.toLocaleString()} stars
                          {repo.isFork ? ' · Fork' : ''}
                          {repo.isArchived ? ' · Archived' : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyName(repo)}
                        className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs transition-colors whitespace-nowrap shrink-0 ${
                          previewDark
                            ? 'border-[#30363d] bg-[#21262d] hover:bg-[#30363d]'
                            : 'border-[#d0d7de] bg-[#f6f8fa] hover:bg-[#eaeef2]'
                        }`}
                      >
                        {copiedId === repo.id ? (
                          <>
                            <Check className="h-3 w-3 text-[#1a7f37]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </li>
                  ))
                )}
              </ul>

              <div
                className={`flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 ${
                  previewDark ? 'border-[#30363d]' : 'border-[#e5e9ef]'
                }`}
              >
                <span
                  className={`text-xs tabular-nums ${
                    previewDark ? 'text-[#8b949e]' : 'text-[#57606a]'
                  }`}
                >
                  {filteredUnlisted.length} shown
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {config.exportFormats.map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      disabled={filteredUnlisted.length === 0}
                      onClick={() => handleExport(fmt)}
                      className={`h-7 rounded-md border px-2.5 text-xs font-medium transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 ${
                        previewDark
                          ? 'border-[#30363d] bg-[#21262d] text-[#e6edf3] hover:bg-[#30363d]'
                          : 'border-[#d0d7de] bg-[#f6f8fa] text-[#24292f] hover:bg-[#eaeef2]'
                      }`}
                    >
                      {fmt === 'urls' ? 'URLs' : fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
