import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { CodeViewer } from './components/CodeViewer';
import { ConfigPanel } from './components/ConfigPanel';
import { GitHubPreview } from './components/GitHubPreview';
import { InstallGuide } from './components/InstallGuide';
import { DEFAULT_CONFIG, generateUserscript, ScriptConfig } from './lib/generateUserscript';

const SCRIPT_FILENAME = 'github-unlisted-stars.user.js';

export default function App() {
  const [config, setConfig] = useState<ScriptConfig>(DEFAULT_CONFIG);

  const scriptCode = useMemo(() => generateUserscript(config), [config]);

  const handleDownload = () => {
    const blob = new Blob([scriptCode], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = SCRIPT_FILENAME;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="min-h-screen bg-[#f6f8fa] text-[#1f2328]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#d0d7de] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-5 sm:px-8">
          <a
            href="#top"
            className="text-base font-bold tracking-tight text-[#1f2328] whitespace-nowrap shrink-0"
          >
            Unlisted Stars
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#57606a] md:flex">
            <a
              href="#script"
              className="transition-colors hover:text-[#1f2328] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Script
            </a>
            <a
              href="#preview"
              className="transition-colors hover:text-[#1f2328] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Preview
            </a>
            <a
              href="#install"
              className="transition-colors hover:text-[#1f2328] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Install
            </a>
            <a
              href="#options"
              className="transition-colors hover:text-[#1f2328] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Options
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0969da] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0860ca] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download Script
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1280px] space-y-14 px-5 py-10 sm:px-8">
        {/* Compact Intro + Workbench */}
        <section id="script" className="scroll-mt-20">
          <div className="max-w-3xl">
            <h1 className="text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight leading-[1.15] text-[#1f2328] text-balance">
              Find GitHub stars that are not in any list
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57606a]">
              A ready-to-install Tampermonkey userscript that compares your starred repositories against every GitHub list, hides already-organized repos inline, and exports the rest.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#656d76]">
              <span>Tampermonkey &amp; Violentmonkey</span>
              <span aria-hidden="true">·</span>
              <span>{config.mode === 'session' ? 'Zero token required' : 'GraphQL PAT mode'}</span>
              <span aria-hidden="true">·</span>
              <span>Handles Turbo navigation</span>
              <span aria-hidden="true">·</span>
              <span>MIT License</span>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
            <ConfigPanel
              config={config}
              onChange={setConfig}
              onReset={() => setConfig(DEFAULT_CONFIG)}
            />
            <CodeViewer
              code={scriptCode}
              filename={SCRIPT_FILENAME}
              onDownload={handleDownload}
            />
          </div>
        </section>

        {/* Interactive Preview */}
        <GitHubPreview config={config} />

        {/* Install & Troubleshooting Guide */}
        <InstallGuide onDownload={handleDownload} />
      </main>

      <footer className="mt-16 border-t border-[#d0d7de] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-[#57606a] sm:px-8">
          <span>Unlisted Stars Tampermonkey Script Workbench</span>
          <span>Generated userscript executes locally in your browser on github.com</span>
        </div>
      </footer>
    </div>
  );
}
