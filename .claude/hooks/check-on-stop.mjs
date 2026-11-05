#!/usr/bin/env node
// Stop: typechecks and tests when src/, test/ or contracts/ have uncommitted changes.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const TAIL_LINES = 40;

function tail(text) {
  return text.trimEnd().split('\n').slice(-TAIL_LINES).join('\n');
}

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return {};
  }
}

function main() {
  const input = readInput();
  if (input.stop_hook_active === true) return 0;

  const cwd = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const status = spawnSync('git', ['status', '--porcelain', '--', 'src', 'test', 'contracts'], {
    cwd,
    encoding: 'utf8',
  });
  if (status.status === 0 && status.stdout.trim() === '') return 0;

  for (const script of ['typecheck', 'test']) {
    const result = spawnSync('npm', ['run', '--silent', script], { cwd, encoding: 'utf8' });
    if (result.status !== 0) {
      const output = result.error ? result.error.message : `${result.stdout}${result.stderr}`;
      process.stderr.write(`npm run ${script} failed:\n${tail(output)}\n`);
      return 2;
    }
  }
  return 0;
}

process.exit(main());
