import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { repoRoot, run, tempProject } from './helpers.mjs';

const SCRIPT = '.claude/hooks/format.mjs';

function project(t, files) {
  const dir = tempProject(t, files);
  symlinkSync(join(repoRoot, 'node_modules'), join(dir, 'node_modules'));
  return dir;
}

function format(dir, filePath) {
  return run(SCRIPT, { dir, input: JSON.stringify({ tool_input: { file_path: filePath } }) });
}

test('badly formatted .ts is rewritten and exits 0', (t) => {
  const dir = project(t, { 'a.ts': 'export   const   x=1\n' });
  const { code, stderr } = format(dir, 'a.ts');
  assert.equal(code, 0, stderr);
  assert.equal(readFileSync(join(dir, 'a.ts'), 'utf8'), 'export const x = 1;\n');
});

test('unfixable lint error exits 2 and reports it', (t) => {
  const dir = project(t, {
    'a.ts': 'export function f(a: number, b: number) {\n  return a == b;\n}\n',
  });
  const { code, stderr } = format(dir, join(dir, 'a.ts'));
  assert.equal(code, 2);
  assert.match(stderr, /noDoubleEquals/);
});

test('.md file exits 0 and is untouched', (t) => {
  const content = '---\nstatus:    requirements\n---\n\n*  odd   markdown\n';
  const dir = project(t, { 'a.md': content });
  assert.equal(format(dir, 'a.md').code, 0);
  assert.equal(readFileSync(join(dir, 'a.md'), 'utf8'), content);
});

test('Biome not installed exits 0 and leaves the file alone', (t) => {
  const content = 'export   const   x=1\n';
  const dir = tempProject(t, { 'a.ts': content });
  mkdirSync(join(dir, 'node_modules'));
  assert.equal(format(dir, 'a.ts').code, 0);
  assert.equal(readFileSync(join(dir, 'a.ts'), 'utf8'), content);
});
