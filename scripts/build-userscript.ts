import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { DEFAULT_CONFIG, generateUserscript } from '../src/lib/generateUserscript';

const rootDir = process.cwd();

const targets = [
  {
    filename: 'github-unlisted-stars.user.js',
    config: { ...DEFAULT_CONFIG, mode: 'session' as const },
  },
  {
    filename: 'github-unlisted-stars-graphql.user.js',
    config: { ...DEFAULT_CONFIG, mode: 'graphql' as const },
  },
];

for (const target of targets) {
  const code = generateUserscript(target.config);
  // Fail fast if generated script has any JavaScript syntax error
  new vm.Script(code, { filename: target.filename });
  const outPath = path.join(rootDir, target.filename);
  fs.writeFileSync(outPath, code, 'utf8');
  const lines = code.split('\n').length;
  const kb = (Buffer.byteLength(code, 'utf8') / 1024).toFixed(1);
  console.log(`Generated ${target.filename} (${lines} lines, ${kb} KB) — syntax OK`);
}
