import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Builds a fresh temp project; the caller's test context removes it afterwards.
export function tempProject(t, files = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'sdd-tooling-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFiles(dir, files);
  return dir;
}

export function writeFiles(dir, files) {
  for (const [path, content] of Object.entries(files)) {
    const target = join(dir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}

// Runs a repo script with the temp project as cwd and CLAUDE_PROJECT_DIR.
export function run(script, { dir, args = [], input, env = {} }) {
  const { SDD_MODE: _ignored, ...base } = process.env;
  const result = spawnSync(process.execPath, [join(repoRoot, script), ...args], {
    cwd: dir,
    input,
    encoding: 'utf8',
    env: { ...base, CLAUDE_PROJECT_DIR: dir, ...env },
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

export function requirements(id, status, lines = []) {
  const frontmatter = status
    ? `---\nid: "${id}"\ntitle: Fixture\nstatus: ${status}\n---\n`
    : `---\nid: "${id}"\ntitle: Fixture\n---\n`;
  return `${frontmatter}\n# Requirements\n\n## Requirements\n\n${lines.join('\n')}\n`;
}
