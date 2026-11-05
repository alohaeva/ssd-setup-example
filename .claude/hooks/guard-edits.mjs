#!/usr/bin/env node
// PreToolUse (Edit|Write|MultiEdit): enforces the spec phases on src/, test/ and contracts/.
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

function block(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

function stripComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, '');
}

function readText(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

// Resolves symlinks and on-disk casing, including for files that do not exist yet.
function canonical(path) {
  const missing = [];
  let current = path;
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) return path;
    missing.unshift(basename(current));
    current = parent;
  }
  return join(realpathSync.native(current), ...missing);
}

function implementingSpecs(root) {
  const specsDir = join(root, 'specs');
  if (!existsSync(specsDir)) return [];
  return readdirSync(specsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{4}-/.test(entry.name))
    .map((entry) => join(specsDir, entry.name))
    .filter((dir) => {
      const text = stripComments(readText(join(dir, 'requirements.md')));
      const frontmatter = /^\s*---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
      if (!frontmatter) return false;
      return /^status:[ \t]*["']?implementing["']?[ \t]*(?:#.*)?$/m.test(frontmatter[1]);
    });
}

function contractSection(designText) {
  const lines = stripComments(designText).split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+Contract changes\s*$/i.test(line));
  if (start === -1) return '';
  const body = [];
  let fenced = false;
  for (const line of lines.slice(start + 1)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (!fenced && /^#{1,2}\s/.test(line)) break;
    body.push(line);
  }
  return body.join('\n').trim();
}

function declaresContractChange(specDir) {
  const section = contractSection(readText(join(specDir, 'design.md')));
  return section !== '' && !/^none\b/i.test(section);
}

function main() {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const filePath = input.tool_input?.file_path;
  if (typeof filePath !== 'string' || filePath === '') return;

  const root = canonical(resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()));
  const target = canonical(resolve(root, filePath));
  const rel = relative(root, target);
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return;

  const top = rel.split(sep)[0];
  if (top !== 'src' && top !== 'test' && top !== 'contracts') return;

  const specs = implementingSpecs(root);

  if (top === 'contracts') {
    if (specs.some(declaresContractChange)) return;
    block(
      `Blocked: ${rel} changes only while a spec is implementing and its design.md declares the ` +
        'change under "## Contract changes". SDD_MODE=quick does not apply to contracts. ' +
        'Declare the change in a spec design, then the user runs /spec-implement <id>.',
    );
  }

  if (specs.length > 0 || process.env.SDD_MODE === 'quick') return;
  block(
    `Blocked: ${rel} can be edited only while a spec is implementing, and no spec is. ` +
      'The user runs /spec-implement <id>, or restarts Claude Code with SDD_MODE=quick for a small fix.',
  );
}

// Only exit code 2 blocks, so an unexpected failure must not let the edit through silently.
try {
  main();
} catch (error) {
  block(`Blocked: guard-edits could not evaluate this edit: ${error.message}`);
}
