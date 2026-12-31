import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  ButtonPlacement,
  DefaultAction,
  ExportFormat,
  ScanMode,
  ScriptConfig,
} from '../lib/generateUserscript';

interface ConfigPanelProps {
  config: ScriptConfig;
  onChange: (next: ScriptConfig) => void;
  onReset: () => void;
}

const EXPORT_OPTIONS: { id: ExportFormat; label: string }[] = [
  { id: 'markdown', label: 'Markdown' },
  { id: 'json', label: 'JSON' },
  { id: 'csv', label: 'CSV' },
  { id: 'urls', label: 'URL list' },
];

export const ConfigPanel: React.FC<ConfigPanelProps> = ({ config, onChange, onReset }) => {
  const update = <K extends keyof ScriptConfig>(key: K, value: ScriptConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const toggleExport = (fmt: ExportFormat) => {
    const exists = config.exportFormats.includes(fmt);
    if (exists && config.exportFormats.length === 1) return; // keep at least one format
    const next = exists
      ? config.exportFormats.filter((item) => item !== fmt)
      : [...config.exportFormats, fmt];
    update('exportFormats', next);
  };

  return (
    <aside id="options" className="scroll-mt-20 rounded-xl border border-[#d0d7de] bg-white p-5">
      <div className="flex items-center justify-between gap-2 border-b border-[#e5e9ef] pb-3.5">
        <h2 className="text-sm font-semibold text-[#1f2328]">Script Options</h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#57606a] transition-colors hover:text-[#1f2328] whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="mt-4 space-y-5">
        {/* Scan Mode */}
        <div>
          <label className="block text-xs font-medium text-[#1f2328]">Scan Method</label>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-[#f6f8fa] p-1 border border-[#e5e9ef]">
            {(
              [
                { value: 'session', label: 'Browser Session' },
                { value: 'graphql', label: 'GraphQL Token' },
              ] as { value: ScanMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => update('mode', opt.value)}
                className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  config.mode === opt.value
                    ? 'bg-white text-[#1f2328] shadow-xs border border-[#d0d7de]'
                    : 'text-[#57606a] hover:text-[#1f2328]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57606a]">
            {config.mode === 'session'
              ? 'Zero setup. Uses your signed-in GitHub browser session to compare lists and stars.'
              : 'Faster for 1,000+ stars. Prompts once for a read:user token saved locally in Tampermonkey.'}
          </p>
        </div>

        {/* Button Placement */}
        <div>
          <label className="block text-xs font-medium text-[#1f2328]">Button Placement</label>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#f6f8fa] p-1 border border-[#e5e9ef]">
            {(
              [
                { value: 'both', label: 'Both' },
                { value: 'toolbar', label: 'Toolbar' },
                { value: 'floating', label: 'Floating' },
              ] as { value: ButtonPlacement; label: string }[]
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => update('buttonPlacement', opt.value)}
                className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  config.buttonPlacement === opt.value
                    ? 'bg-white text-[#1f2328] shadow-xs border border-[#d0d7de]'
                    : 'text-[#57606a] hover:text-[#1f2328]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Default Action */}
        <div>
          <label htmlFor="cfg-default-action" className="block text-xs font-medium text-[#1f2328]">
            When clicking the button
          </label>
          <select
            id="cfg-default-action"
            value={config.defaultAction}
            onChange={(e) => update('defaultAction', e.target.value as DefaultAction)}
            className="mt-1.5 h-9 w-full rounded-lg border border-[#d0d7de] bg-white px-3 text-xs text-[#1f2328]"
          >
            <option value="drawer">Open Unlisted Stars drawer</option>
            <option value="inline">Hide listed repos inline on page</option>
          </select>
        </div>

        {/* Username override */}
        <div>
          <label htmlFor="cfg-username" className="block text-xs font-medium text-[#1f2328]">
            GitHub username override
          </label>
          <input
            id="cfg-username"
            type="text"
            value={config.usernameOverride}
            onChange={(e) => update('usernameOverride', e.target.value)}
            placeholder="Auto-detect signed-in user"
            className="mt-1.5 h-9 w-full rounded-lg border border-[#d0d7de] bg-white px-3 text-xs text-[#1f2328] placeholder-[#8b949e]"
          />
        </div>

        {/* Ignored lists */}
        <div>
          <label htmlFor="cfg-ignored" className="block text-xs font-medium text-[#1f2328]">
            Ignore lists (comma-separated)
          </label>
          <input
            id="cfg-ignored"
            type="text"
            value={config.ignoredLists}
            onChange={(e) => update('ignoredLists', e.target.value)}
            placeholder="e.g. inbox, maybe, watch-later"
            className="mt-1.5 h-9 w-full rounded-lg border border-[#d0d7de] bg-white px-3 text-xs text-[#1f2328] placeholder-[#8b949e]"
          />
          <p className="mt-1 text-[11px] text-[#656d76]">
            Stars only in ignored lists still show as unlisted.
          </p>
        </div>

        {/* Rate limits & caching */}
        <div className="border-t border-[#e5e9ef] pt-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cfg-concurrency" className="block text-xs font-medium text-[#1f2328]">
                Concurrency
              </label>
              <input
                id="cfg-concurrency"
                type="number"
                min={1}
                max={8}
                value={config.concurrency}
                onChange={(e) => update('concurrency', Number(e.target.value) || 1)}
                className="mt-1 h-9 w-full rounded-lg border border-[#d0d7de] bg-white px-2.5 font-mono text-xs text-[#1f2328] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cfg-delay" className="block text-xs font-medium text-[#1f2328]">
                Delay (ms)
              </label>
              <input
                id="cfg-delay"
                type="number"
                min={0}
                max={2000}
                step={20}
                value={config.requestDelayMs}
                onChange={(e) => update('requestDelayMs', Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 h-9 w-full rounded-lg border border-[#d0d7de] bg-white px-2.5 font-mono text-xs text-[#1f2328] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cfg-max-pages" className="block text-xs font-medium text-[#1f2328]">
                Max pages
              </label>
              <input
                id="cfg-max-pages"
                type="number"
                min={10}
                max={500}
                step={10}
                value={config.maxPages}
                onChange={(e) => update('maxPages', Math.max(10, Number(e.target.value) || 10))}
                className="mt-1 h-9 w-full rounded-lg border border-[#d0d7de] bg-white px-2.5 font-mono text-xs text-[#1f2328] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cfg-cache" className="block text-xs font-medium text-[#1f2328]">
                Cache (min)
              </label>
              <input
                id="cfg-cache"
                type="number"
                min={0}
                max={240}
                step={5}
                value={config.cacheTtlMinutes}
                onChange={(e) =>
                  update('cacheTtlMinutes', Math.max(0, Number(e.target.value) || 0))
                }
                className="mt-1 h-9 w-full rounded-lg border border-[#d0d7de] bg-white px-2.5 font-mono text-xs text-[#1f2328] tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Default filters */}
        <div className="space-y-2 border-t border-[#e5e9ef] pt-4">
          <div className="text-xs font-medium text-[#1f2328]">Default filters</div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#24292f]">
            <input
              type="checkbox"
              checked={config.hideForksByDefault}
              onChange={(e) => update('hideForksByDefault', e.target.checked)}
              className="h-4 w-4 rounded border-[#d0d7de] accent-[#0969da]"
            />
            Hide forked repositories
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#24292f]">
            <input
              type="checkbox"
              checked={config.hideArchivedByDefault}
              onChange={(e) => update('hideArchivedByDefault', e.target.checked)}
              className="h-4 w-4 rounded border-[#d0d7de] accent-[#0969da]"
            />
            Hide archived repositories
          </label>
        </div>

        {/* Export Formats */}
        <div className="border-t border-[#e5e9ef] pt-4">
          <div className="text-xs font-medium text-[#1f2328]">Export buttons in drawer</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {EXPORT_OPTIONS.map((fmt) => {
              const checked = config.exportFormats.includes(fmt.id);
              return (
                <label
                  key={fmt.id}
                  className="flex cursor-pointer items-center gap-2 text-xs text-[#24292f]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleExport(fmt.id)}
                    className="h-4 w-4 rounded border-[#d0d7de] accent-[#0969da]"
                  />
                  {fmt.label}
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
