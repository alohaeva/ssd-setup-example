import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { run, tempProject, writeFiles } from './helpers.mjs';

const SCRIPT = '.claude/hooks/check-on-stop.mjs';

function packageJson(typecheck, testCode) {
  return JSON.stringify({
    scripts: {
      typecheck: `node -e "console.error('typecheck ran'); process.exit(${typecheck})"`,
      test: `node -e "console.error('test ran'); process.exit(${testCode})"`,
    },
  });
}

function gitRepo(t, typecheck, testCode) {
  const dir = tempProject(t, {
    'package.json': packageJson(typecheck, testCode),
    'src/app.ts': 'export const x = 1;\n',
  });
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  git('init', '-q');
  git('add', '.');
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'init');
  return dir;
}

function stop(dir, input = {}) {
  return run(SCRIPT, { dir, input: JSON.stringify(input) });
}

test('stop_hook_active true exits 0 without running anything', (t) => {
  const dir = gitRepo(t, 1, 1);
  writeFiles(dir, { 'src/app.ts': 'export const x = 2;\n' });
  const { code, stderr } = stop(dir, { stop_hook_active: true });
  assert.equal(code, 0);
  assert.equal(stderr, '');
});

test('clean tree exits 0 without running the scripts', (t) => {
  const dir = gitRepo(t, 1, 1);
  const { code, stderr } = stop(dir);
  assert.equal(code, 0);
  assert.equal(stderr, '');
});

test('changes outside src, test and contracts exit 0', (t) => {
  const dir = gitRepo(t, 1, 1);
  writeFiles(dir, { 'README.md': 'changed\n' });
  assert.equal(stop(dir).code, 0);
});

test('changed src/ with failing typecheck exits 2 and stops there', (t) => {
  const dir = gitRepo(t, 1, 0);
  writeFiles(dir, { 'src/app.ts': 'export const x = 2;\n' });
  const { code, stderr } = stop(dir);
  assert.equal(code, 2);
  assert.match(stderr, /typecheck ran/);
  assert.doesNotMatch(stderr, /test ran/);
});

test('changed src/ with failing test exits 2', (t) => {
  const dir = gitRepo(t, 0, 1);
  writeFiles(dir, { 'src/app.ts': 'export const x = 2;\n' });
  const { code, stderr } = stop(dir);
  assert.equal(code, 2);
  assert.match(stderr, /test ran/);
});

test('changed src/ with both scripts passing exits 0', (t) => {
  const dir = gitRepo(t, 0, 0);
  writeFiles(dir, { 'src/app.ts': 'export const x = 2;\n' });
  assert.equal(stop(dir).code, 0);
});
