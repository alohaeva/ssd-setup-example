#!/usr/bin/env node
// Traceability check for specs. Usage: node scripts/spec-check.mjs [--strict] [NNNN]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const STATUSES = ['requirements', 'design', 'tasks', 'implementing', 'done'];
const SPEC_DIR = /^\d{4}-/;
const TEST_FILE = /\.(test|spec)\.[^/\\]+$/;
const TAG = /\[(\d{4})-R(\d+)\]/g;
const REQUIREMENT = /^\s*-\s+\*\*R(\d+)\*\*/;
const SUPERSEDED = /\(superseded by \d{4}\)/;
const TASK = /^\s*-\s+\[([ xX])\]\s+\*\*T(\d+)\*\*\s*(?:\(([^)]*)\))?/;

function stripComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, '');
}

function readText(path) {
  return existsSync(path) ? stripComments(readFileSync(path, 'utf8')) : '';
}

function parseStatus(text) {
  const frontmatter = /^\s*---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!frontmatter) return '';
  const match = /^status:[ \t]*["']?([\w-]*)["']?[ \t]*(?:#.*)?$/m.exec(frontmatter[1]);
  return match ? match[1] : '';
}

function parseRequirements(text) {
  const requirements = new Map();
  const duplicates = new Set();
  for (const line of text.split(/\r?\n/)) {
    const match = REQUIREMENT.exec(line);
    if (!match) continue;
    const name = `R${match[1]}`;
    if (requirements.has(name)) duplicates.add(name);
    requirements.set(name, { active: !SUPERSEDED.test(line) });
  }
  return { requirements, duplicates };
}

function parseTasks(text) {
  const tasks = [];
  for (const line of text.split(/\r?\n/)) {
    const match = TASK.exec(line);
    if (!match) continue;
    tasks.push({
      name: `T${match[2]}`,
      open: match[1] === ' ',
      refs: (match[3] ?? '').match(/\bR\d+\b/g) ?? [],
    });
  }
  return tasks;
}

function loadSpecs() {
  if (!existsSync('specs')) return [];
  return readdirSync('specs', { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && SPEC_DIR.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .map((folder) => {
      const dir = join('specs', folder);
      const requirementsText = readText(join(dir, 'requirements.md'));
      return {
        folder,
        id: folder.slice(0, 4),
        status: parseStatus(requirementsText),
        ...parseRequirements(requirementsText),
        tasks: parseTasks(readText(join(dir, 'tasks.md'))),
      };
    });
}

function testFiles(dir) {
  if (!existsSync(dir)) return [];
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...testFiles(path));
    else if (entry.isFile() && TEST_FILE.test(entry.name)) files.push(path);
  }
  return files;
}

function loadTags() {
  const tags = [];
  for (const file of [...testFiles('test'), ...testFiles('src')]) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const match of line.matchAll(TAG)) {
        tags.push({
          id: match[1],
          requirement: `R${match[2]}`,
          where: `${relative('.', file)}:${index + 1}`,
        });
      }
    });
  }
  return tags;
}

function checkSpec(spec, tags, strict, report) {
  const { warn, error } = report;
  const label = spec.folder;
  const active = [...spec.requirements].filter(([, r]) => r.active).map(([name]) => name);
  const tested = new Set(tags.filter((t) => t.id === spec.id).map((t) => t.requirement));
  const untested = active.filter((name) => !tested.has(name));

  if (!spec.status) error(`${label}: missing status`);
  else if (!STATUSES.includes(spec.status)) error(`${label}: unknown status "${spec.status}"`);

  for (const name of spec.duplicates) error(`${label}: ${name} is defined more than once`);

  if (['tasks', 'implementing', 'done'].includes(spec.status)) {
    const referenced = new Set();
    for (const task of spec.tasks) {
      for (const ref of task.refs) {
        referenced.add(ref);
        if (!spec.requirements.has(ref)) {
          error(`${label}: ${task.name} references ${ref}, which does not exist`);
        }
      }
    }
    for (const name of active) {
      if (!referenced.has(name)) warn(`${label}: ${name} is in no task`);
    }
  }

  const open = spec.tasks.filter((task) => task.open);
  if (spec.status === 'implementing') {
    const complain = strict ? error : warn;
    for (const name of untested) complain(`${label}: ${name} has no tagged test`);
    if (strict) for (const task of open) error(`${label}: ${task.name} is still open`);
  }
  if (spec.status === 'done') {
    for (const name of untested) error(`${label}: ${name} has no tagged test`);
    for (const task of open) error(`${label}: ${task.name} is still open`);
  }

  const status = spec.status || 'no status';
  const count = active.length - untested.length;
  console.log(`${label} [${status}] ${count}/${active.length} requirements have tests`);
}

function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const filter = args.find((arg) => arg !== '--strict');

  const warnings = [];
  const errors = [];
  const report = {
    warn: (message) => warnings.push(message),
    error: (message) => errors.push(message),
  };

  const allSpecs = loadSpecs();
  const specs = filter ? allSpecs.filter((spec) => spec.id === filter) : allSpecs;
  const tags = loadTags().filter((tag) => !filter || tag.id === filter);

  if (filter && specs.length === 0) report.error(`no spec with id ${filter}`);

  for (const spec of specs) checkSpec(spec, tags, strict, report);

  for (const tag of tags) {
    const owners = allSpecs.filter((spec) => spec.id === tag.id);
    if (owners.length === 0) {
      report.error(
        `${tag.where}: [${tag.id}-${tag.requirement}] points to a spec that does not exist`,
      );
    } else if (!owners.some((spec) => spec.requirements.has(tag.requirement))) {
      report.error(
        `${tag.where}: [${tag.id}-${tag.requirement}] points to a requirement that does not exist`,
      );
    }
  }

  for (const message of warnings) console.log(`warning: ${message}`);
  for (const message of errors) console.error(`error: ${message}`);

  if (errors.length > 0) {
    console.error(`spec-check: ${errors.length} error(s)`);
    process.exit(1);
  }
  console.log(allSpecs.length === 0 ? 'spec-check: no specs yet' : 'spec-check: ok');
}

main();
