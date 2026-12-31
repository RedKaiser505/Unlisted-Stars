import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Search, X } from 'lucide-react';

interface CodeViewerProps {
  code: string;
  filename: string;
  onDownload: () => void;
}

const JS_KEYWORDS = new Set([
  'async',
  'await',
  'break',
  'case',
  'catch',
  'const',
  'continue',
  'default',
  'else',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'in',
  'let',
  'new',
  'null',
  'of',
  'return',
  'switch',
  'throw',
  'true',
  'try',
  'typeof',
  'undefined',
  'var',
  'void',
  'while',
]);

interface Token {
  text: string;
  cls: string;
}

function tokenizeLine(line: string): Token[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//')) {
    const isMeta = /^\/\/\s*(@|==UserScript==|==\/UserScript==)/.test(trimmed);
    return [{ text: line, cls: isMeta ? 'text-[#7ee787]' : 'text-[#8b949e]' }];
  }

  const tokens: Token[] = [];
  const regex =
    /(\/\/.*$|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b|[^\s\w]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: line.slice(lastIndex, match.index), cls: 'text-[#e6edf3]' });
    }
    const word = match[0];
    let cls = 'text-[#e6edf3]';

    if (word.startsWith('//')) {
      cls = 'text-[#8b949e]';
    } else if (word.startsWith("'") || word.startsWith('"') || word.startsWith('`')) {
      cls = 'text-[#a5d6ff]';
    } else if (/^\d/.test(word)) {
      cls = 'text-[#79c0ff]';
    } else if (JS_KEYWORDS.has(word)) {
      cls = 'text-[#ff7b72]';
    } else if (/^[A-Z][A-Z0-9_]+$/.test(word)) {
      cls = 'text-[#79c0ff]';
    } else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(word) && line[match.index + word.length] === '(') {
      cls = 'text-[#d2a8ff]';
    }

    tokens.push({ text: word, cls });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ text: line.slice(lastIndex), cls: 'text-[#e6edf3]' });
  }

  return tokens.length ? tokens : [{ text: line, cls: 'text-[#e6edf3]' }];
}

export const CodeViewer: React.FC<CodeViewerProps> = ({ code, filename, onDownload }) => {
  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const lines = useMemo(() => code.split('\n'), [code]);
  const byteSize = useMemo(() => new Blob([code]).size, [code]);

  const matchedLineNumbers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return new Set<number>();
    const hits = new Set<number>();
    lines.forEach((line, i) => {
      if (line.toLowerCase().includes(q)) hits.add(i);
    });
    return hits;
  }, [lines, searchQuery]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[#d0d7de] bg-[#0d1117]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#30363d] bg-[#161b22] px-4 py-3">
        <div className="min-w-0">
          <div className="truncate font-mono text-sm font-medium text-[#e6edf3]">{filename}</div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-[#8b949e] tabular-nums">
            <span>{lines.length.toLocaleString()} lines</span>
            <span aria-hidden="true">·</span>
            <span>{(byteSize / 1024).toFixed(1)} KB</span>
            <span aria-hidden="true">·</span>
            <span>JavaScript</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8b949e]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find in script"
              aria-label="Find in script"
              className="h-9 w-40 rounded-lg border border-[#30363d] bg-[#0d1117] pl-8 pr-7 text-xs text-[#e6edf3] placeholder-[#6e7681] focus:border-[#58a6ff] focus:outline-none sm:w-44"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 text-[#8b949e] hover:text-[#e6edf3]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#30363d] bg-[#21262d] px-3 text-xs font-medium text-[#e6edf3] transition-colors hover:bg-[#30363d] whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#3fb950]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Script
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onDownload}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0969da] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#0860ca] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </div>
      </div>

      {searchQuery.trim() && (
        <div className="border-b border-[#30363d] bg-[#161b22]/60 px-4 py-1.5 text-xs text-[#8b949e] tabular-nums">
          {matchedLineNumbers.size === 0
            ? `No lines match "${searchQuery.trim()}"`
            : `${matchedLineNumbers.size} matching ${matchedLineNumbers.size === 1 ? 'line' : 'lines'} highlighted`}
        </div>
      )}

      {/* Code viewport */}
      <div className="code-scroll max-h-[620px] overflow-auto bg-[#0d1117] font-mono text-[12.5px] leading-[1.6]">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => {
              const isMatch = matchedLineNumbers.has(idx);
              const tokens = tokenizeLine(line);
              return (
                <tr key={idx} className={isMatch ? 'bg-[#bb8009]/20' : 'hover:bg-[#161b22]/60'}>
                  <td className="sticky left-0 w-12 select-none bg-[#0d1117] pr-3 pl-3 text-right align-top text-[#484f58] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="whitespace-pre pr-6 align-top">
                    {line === '' ? ' ' : tokens.map((tok, tIdx) => (
                      <span key={tIdx} className={tok.cls}>
                        {tok.text}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
