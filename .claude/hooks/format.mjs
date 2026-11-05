#!/usr/bin/env node
// PostToolUse (Edit|Write|MultiEdit): runs Biome on the edited file.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const EXTENSIONS = new Set(['.ts', '.mts', '.js', '.mjs', '.json']);
const TAIL_LINES = 40;

function tail(text) {
  return text.trimEnd().split('\n').slice(-TAIL_LINES).join('\n');
}

function main() {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const filePath = input.tool_input?.file_path;
  if (typeof filePath !== 'string' || !EXTENSIONS.has(extname(filePath))) return 0;

  const root = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  const biome = join(root, 'node_modules', '.bin', 'biome');
  const file = resolve(root, filePath);
  if (!existsSync(biome) || !existsSync(file)) return 0;

  const result = spawnSync(biome, ['check', '--write', '--no-errors-on-unmatched', file], {
    cwd: root,
    encoding: 'utf8',
  });
  if (result.status === 0) return 0;

  const output = result.error ? result.error.message : `${result.stdout}${result.stderr}`;
  process.stderr.write(`Biome reports problems in ${filePath}:\n${tail(output)}\n`);
  return 2;
}

process.exit(main());
