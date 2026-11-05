import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { requirements, run, tempProject } from './helpers.mjs';

const SCRIPT = '.claude/hooks/guard-edits.mjs';
const YAML_DECLARED =
  '# Design\n\n## Contract changes\n\n```yaml\n## a yaml comment\npaths: {}\n```\n\nBreaking: no\n\n## Data and state\n\nNone.\n';

function guard(dir, filePath, env) {
  return run(SCRIPT, {
    dir,
    env,
    input: JSON.stringify({ cwd: dir, tool_input: { file_path: filePath } }),
  }).code;
}

function implementing(t, design) {
  const files = { 'specs/0001-a/requirements.md': requirements('0001', 'implementing') };
  if (design !== undefined) files['specs/0001-a/design.md'] = design;
  return tempProject(t, files);
}

test('no implementing spec: src/ and test/ are blocked with instructions', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'tasks'),
  });
  assert.equal(guard(dir, 'src/app.ts'), 2);
  assert.equal(guard(dir, 'test/app.test.ts'), 2);
  const { stderr } = run(SCRIPT, {
    dir,
    input: JSON.stringify({ tool_input: { file_path: 'src/app.ts' } }),
  });
  assert.match(stderr, /\/spec-implement <id>/);
  assert.match(stderr, /SDD_MODE=quick/);
});

test('no implementing spec: specs/ and README.md are allowed', (t) => {
  const dir = tempProject(t);
  assert.equal(guard(dir, 'specs/0001-a/requirements.md'), 0);
  assert.equal(guard(dir, 'README.md'), 0);
});

test('no implementing spec: a path outside the repo is allowed', (t) => {
  const dir = tempProject(t);
  assert.equal(guard(dir, '/somewhere/else/src/app.ts'), 0);
  assert.equal(guard(dir, '../src/app.ts'), 0);
});

test('a path that climbs back into src/ is still blocked', (t) => {
  const dir = tempProject(t);
  assert.equal(guard(dir, 'docs/../src/app.ts'), 2);
});

test('SDD_MODE=quick: src/ is allowed and contracts/ is blocked', (t) => {
  const dir = tempProject(t);
  const env = { SDD_MODE: 'quick' };
  assert.equal(guard(dir, 'src/app.ts', env), 0);
  assert.equal(guard(dir, 'contracts/openapi.yaml', env), 2);
});

test('implementing spec with a declared contract change: contracts/ is allowed', (t) => {
  const dir = implementing(t, YAML_DECLARED);
  assert.equal(guard(dir, 'contracts/openapi.yaml'), 0);
  assert.equal(guard(dir, 'src/app.ts'), 0);
});

test('contract section None. blocks contracts/', (t) => {
  const dir = implementing(t, '# Design\n\n## Contract changes\n\nNone.\n\n## Data and state\n');
  assert.equal(guard(dir, 'contracts/openapi.yaml'), 2);
});

test('contract section with only a comment blocks contracts/', (t) => {
  const dir = implementing(
    t,
    '## Contract changes\n\n<!-- ```yaml\npaths: {}\n``` -->\n\n## Data and state\n\nText here.\n',
  );
  assert.equal(guard(dir, 'contracts/openapi.yaml'), 2);
});

test('implementing spec without a design blocks contracts/', (t) => {
  const dir = implementing(t);
  assert.equal(guard(dir, 'contracts/openapi.yaml'), 2);
});

test('absolute and relative paths give the same result', (t) => {
  const blocked = tempProject(t);
  assert.equal(guard(blocked, 'src/app.ts'), 2);
  assert.equal(guard(blocked, join(blocked, 'src/app.ts')), 2);
  assert.equal(guard(blocked, 'README.md'), 0);
  assert.equal(guard(blocked, join(blocked, 'README.md')), 0);

  const allowed = implementing(t, YAML_DECLARED);
  assert.equal(guard(allowed, 'src/app.ts'), 0);
  assert.equal(guard(allowed, join(allowed, 'src/app.ts')), 0);
  assert.equal(guard(allowed, 'contracts/openapi.yaml'), 0);
  assert.equal(guard(allowed, join(allowed, 'contracts/openapi.yaml')), 0);
});
