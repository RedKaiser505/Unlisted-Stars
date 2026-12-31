import React from 'react';
import { Download } from 'lucide-react';

interface InstallGuideProps {
  onDownload: () => void;
}

const STEPS = [
  {
    num: '01.',
    title: 'Install Tampermonkey (or Violentmonkey)',
    body: 'Install the Tampermonkey browser extension on Chrome, Firefox, Edge, or Safari. On Chromium browsers (Chrome / Edge / Brave), open Extensions → Tampermonkey → Details and enable "Allow User Scripts" (or Developer Mode).',
  },
  {
    num: '02.',
    title: 'Add the userscript',
    body: 'Click Download to save github-unlisted-stars.user.js and drag it into your browser, or open the Tampermonkey dashboard, click "Create a new script", paste the copied script, and press Ctrl+S / Cmd+S to save.',
  },
  {
    num: '03.',
    title: 'Open your GitHub Stars page',
    body: 'Navigate to github.com/your-username?tab=stars while signed in. Click the "Unlisted Stars" button (or launch it from the Tampermonkey toolbar menu) to scan every list and show only the repos not in any list.',
  },
];

const NOTES = [
  {
    heading: 'Have more than 1,000 stars?',
    detail:
      'Switch Scan Method to GraphQL Token in Script Options. It queries GitHub’s GraphQL API directly in batches of 100 and completes in a few seconds instead of crawling dozens of HTML pages.',
  },
  {
    heading: 'Getting HTTP 429 rate-limit errors?',
    detail:
      'Lower Concurrency to 1–2 and raise Delay (ms) to 350–500 in Script Options. Results are cached in sessionStorage so opening the drawer again won’t trigger another crawl.',
  },
  {
    heading: 'Does it work with private lists?',
    detail:
      'Yes, as long as you are signed into GitHub in the same browser session. In GraphQL mode, use a classic PAT with the read:user scope (or a fine-grained token with starring read access).',
  },
  {
    heading: 'How to organize quickly',
    detail:
      'Click "Hide listed on page" inside the drawer to collapse every repository that already belongs to a list on the current GitHub Stars page, leaving only unlisted repos so you can click GitHub’s native list picker directly.',
  },
];

export const InstallGuide: React.FC<InstallGuideProps> = ({ onDownload }) => {
  return (
    <section id="install" className="scroll-mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e5e9ef] pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#1f2328]">
            Install & Usage Guide
          </h2>
          <p className="mt-1 text-sm text-[#57606a]">
            Runs entirely inside your browser. No external servers, trackers, or third-party credentials required.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownload}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d0d7de] bg-white px-3.5 text-xs font-medium text-[#1f2328] transition-colors hover:bg-[#f6f8fa] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Download .user.js
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        {STEPS.map((step) => (
          <div key={step.num} className="rounded-xl border border-[#d0d7de] bg-white p-5">
            <h3 className="text-sm font-semibold text-[#1f2328]">
              <span className="mr-1.5 font-mono text-[#0969da] tabular-nums">{step.num}</span>
              {step.title}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[#57606a]">{step.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-[#d0d7de] bg-white p-6">
        <h3 className="text-sm font-semibold text-[#1f2328]">Tips & Troubleshooting</h3>
        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
          {NOTES.map((item, idx) => (
            <div
              key={item.heading}
              className={`border-[#e5e9ef] ${
                idx === 0
                  ? 'pt-0 border-t-0'
                  : idx === 1
                    ? 'border-t pt-3.5 md:border-t-0 md:pt-0'
                    : 'border-t pt-3.5'
              }`}
            >
              <dt className="text-sm font-medium text-[#1f2328]">{item.heading}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-[#57606a]">{item.detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};
