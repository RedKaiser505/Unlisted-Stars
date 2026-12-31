export interface SampleRepo {
  id: number;
  fullName: string;
  url: string;
  description: string;
  language: string;
  stars: number;
  updatedLabel: string;
  isFork: boolean;
  isArchived: boolean;
  inLists: string[];
}

export const SAMPLE_LISTS = ['CLI Tools', 'Frontend', 'Systems & Rust'];

export const SAMPLE_REPOS: SampleRepo[] = [
  {
    id: 1,
    fullName: 'jqlang/jq',
    url: 'https://github.com/jqlang/jq',
    description: 'Command-line JSON processor for filtering, mapping, and transforming structured data.',
    language: 'C',
    stars: 31400,
    updatedLabel: 'Updated 3 days ago',
    isFork: false,
    isArchived: false,
    inLists: ['CLI Tools'],
  },
  {
    id: 2,
    fullName: 'sindresorhus/got',
    url: 'https://github.com/sindresorhus/got',
    description: 'Human-friendly and powerful HTTP request library for Node.js.',
    language: 'TypeScript',
    stars: 14600,
    updatedLabel: 'Updated 1 week ago',
    isFork: false,
    isArchived: false,
    inLists: [],
  },
  {
    id: 3,
    fullName: 'BurntSushi/ripgrep',
    url: 'https://github.com/BurntSushi/ripgrep',
    description: 'Recursively searches directories for a regex pattern while respecting .gitignore.',
    language: 'Rust',
    stars: 50200,
    updatedLabel: 'Updated 2 days ago',
    isFork: false,
    isArchived: false,
    inLists: ['CLI Tools', 'Systems & Rust'],
  },
  {
    id: 4,
    fullName: 'caddyserver/caddy',
    url: 'https://github.com/caddyserver/caddy',
    description: 'Fast and extensible multi-platform HTTP/1-2-3 web server with automatic HTTPS.',
    language: 'Go',
    stars: 61800,
    updatedLabel: 'Updated 5 hours ago',
    isFork: false,
    isArchived: false,
    inLists: [],
  },
  {
    id: 5,
    fullName: 'typst/typst',
    url: 'https://github.com/typst/typst',
    description: 'A new markup-based typesetting system designed to be powerful and easy to learn.',
    language: 'Rust',
    stars: 37900,
    updatedLabel: 'Updated yesterday',
    isFork: false,
    isArchived: false,
    inLists: [],
  },
  {
    id: 6,
    fullName: 'tailwindlabs/tailwindcss',
    url: 'https://github.com/tailwindlabs/tailwindcss',
    description: 'A utility-first CSS framework for rapid UI development.',
    language: 'TypeScript',
    stars: 85100,
    updatedLabel: 'Updated 4 days ago',
    isFork: false,
    isArchived: false,
    inLists: ['Frontend'],
  },
  {
    id: 7,
    fullName: 'duckdb/duckdb',
    url: 'https://github.com/duckdb/duckdb',
    description: 'In-process SQL OLAP database management system built for fast analytical queries.',
    language: 'C++',
    stars: 26300,
    updatedLabel: 'Updated 1 day ago',
    isFork: false,
    isArchived: false,
    inLists: [],
  },
  {
    id: 8,
    fullName: 'astral-sh/uv',
    url: 'https://github.com/astral-sh/uv',
    description: 'An extremely fast Python package and project manager, written in Rust.',
    language: 'Rust',
    stars: 41200,
    updatedLabel: 'Updated 8 hours ago',
    isFork: false,
    isArchived: false,
    inLists: [],
  },
  {
    id: 9,
    fullName: 'example-fork/legacy-parser',
    url: 'https://github.com/example-fork/legacy-parser',
    description: 'Lightweight PEG grammar fork kept for reference on older log formats.',
    language: 'JavaScript',
    stars: 340,
    updatedLabel: 'Archived 2 years ago',
    isFork: true,
    isArchived: true,
    inLists: [],
  },
];
