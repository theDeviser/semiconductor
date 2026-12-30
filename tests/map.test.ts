import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';

const links = (file: string) => [...readFileSync(file, 'utf8').matchAll(/\]\(([^)#\s]+)[^)]*\)/g)].map((m) => m[1]).filter((l) => !/^https?:/.test(l));
const notes = ['README.md', 'AGENTS.md', 'CLAUDE.md', 'DESIGN.md', 'CREDITS.md', 'llms.txt',
  ...['docs/project', 'docs/brand', 'media/trailer', 'research'].filter((d) => existsSync(d)).flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.md')).map((f) => join(d, f)))];

test.each(notes)('every link in %s leads somewhere', (file) => {
  expect(links(file).filter((l) => !existsSync(join(dirname(file), l)))).toEqual([]);
});

test('the map names every folder', () => {
  const inside = (d: string) => readdirSync(d, { withFileTypes: true }).filter((f) => f.isDirectory() && !f.name.startsWith('.')).map((f) => join(d, f.name));
  const map = readFileSync('llms.txt', 'utf8');
  // built or installed, not kept
  const skip = ['node_modules', 'dist', 'public/mediapipe'];
  expect([...inside('.'), ...inside('src'), ...inside('public'), ...inside('docs')].filter((d) => !skip.includes(d) && !map.includes(`${d}/`))).toEqual([]);
});
