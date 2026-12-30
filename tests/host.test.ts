import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]));

test('every file fits the 25 MiB limit on Cloudflare Pages', () => {
  expect(files('public').filter((f) => statSync(f).size > 25 * 1024 * 1024)).toEqual([]);
});

test('the host lets this site, and only this site, ask for the camera', () => {
  const rules = readFileSync('public/_headers', 'utf8');
  expect(rules).toMatch(/^\/\*$[\s\S]*?^ {2}Permissions-Policy: camera=\(self\), microphone=\(\)/m);
  // both hosts join a header that is set twice, which would break these
  expect(rules.match(/Permissions-Policy/g)).toHaveLength(1);
});
