import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requirements, run, tempProject } from './helpers.mjs';

const SCRIPT = 'scripts/spec-check.mjs';
const R1 = '- **R1** WHEN a, THE SYSTEM SHALL b.';
const R2 = '- **R2** WHEN c, THE SYSTEM SHALL d.';
const testFile = (...tags) =>
  tags.map((tag) => `test('${tag} does a thing', () => {});`).join('\n');

test('no specs exits 0 and says so', (t) => {
  const dir = tempProject(t);
  const { code, stdout } = run(SCRIPT, { dir });
  assert.equal(code, 0);
  assert.match(stdout, /spec-check: no specs yet/);
});

test('task referencing R9 that does not exist exits 1', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'tasks', [R1]),
    'specs/0001-a/tasks.md': '- [ ] **T1** (R1, R9) Do it — done when: done\n',
  });
  const { code, stderr } = run(SCRIPT, { dir });
  assert.equal(code, 1);
  assert.match(stderr, /error: .*T1 references R9/);
});

test('requirement in no task warns and exits 0', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'tasks', [R1, R2]),
    'specs/0001-a/tasks.md': '- [ ] **T1** (R1) Do it — done when: done\n',
  });
  const { code, stdout } = run(SCRIPT, { dir });
  assert.equal(code, 0);
  assert.match(stdout, /warning: .*R2 is in no task/);
  assert.match(stdout, /spec-check: ok/);
});

test('implementing with untested requirements warns, and fails with --strict', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'implementing', [R1, R2]),
    'specs/0001-a/tasks.md': '- [x] **T1** (R1, R2) Do it — done when: done\n',
    'test/a.test.ts': testFile('[0001-R1]'),
  });
  const loose = run(SCRIPT, { dir });
  assert.equal(loose.code, 0);
  assert.match(loose.stdout, /0001-a \[implementing\] 1\/2 requirements have tests/);
  assert.match(loose.stdout, /warning: .*R2 has no tagged test/);

  const strict = run(SCRIPT, { dir, args: ['--strict'] });
  assert.equal(strict.code, 1);
  assert.match(strict.stderr, /error: .*R2 has no tagged test/);
});

test('implementing with an open task fails only with --strict', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'implementing', [R1]),
    'specs/0001-a/tasks.md': '- [ ] **T1** (R1) Do it — done when: done\n',
    'test/a.test.ts': testFile('[0001-R1]'),
  });
  assert.equal(run(SCRIPT, { dir }).code, 0);
  const strict = run(SCRIPT, { dir, args: ['--strict'] });
  assert.equal(strict.code, 1);
  assert.match(strict.stderr, /error: .*T1 is still open/);
});

test('done with an untested requirement exits 1', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'done', [R1]),
    'specs/0001-a/tasks.md': '- [x] **T1** (R1) Do it — done when: done\n',
  });
  const { code, stderr } = run(SCRIPT, { dir });
  assert.equal(code, 1);
  assert.match(stderr, /error: .*R1 has no tagged test/);
});

test('done with an open task exits 1', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'done', [R1]),
    'specs/0001-a/tasks.md': '- [ ] **T1** (R1) Do it — done when: done\n',
    'test/a.test.ts': testFile('[0001-R1]'),
  });
  const { code, stderr } = run(SCRIPT, { dir });
  assert.equal(code, 1);
  assert.match(stderr, /error: .*T1 is still open/);
});

test('orphan tag [0001-R7] exits 1 and names file and line', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'requirements', [R1]),
    'test/a.test.ts': `// first line\n${testFile('[0001-R7]')}\n`,
  });
  const { code, stderr } = run(SCRIPT, { dir });
  assert.equal(code, 1);
  assert.match(stderr, /error: test\/a\.test\.ts:2: \[0001-R7\]/);
});

test('tag pointing to a spec that does not exist exits 1', (t) => {
  const dir = tempProject(t, { 'src/a.spec.ts': testFile('[0042-R1]') });
  const { code, stderr } = run(SCRIPT, { dir });
  assert.equal(code, 1);
  assert.match(stderr, /\[0042-R1\] points to a spec/);
});

test('superseded requirement is not required, and its tag stays valid', (t) => {
  const superseded = '- **R2** (superseded by 0002) WHEN c, THE SYSTEM SHALL d.';
  const notRequired = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'done', [R1, superseded]),
    'specs/0001-a/tasks.md': '- [x] **T1** (R1) Do it — done when: done\n',
    'test/a.test.ts': testFile('[0001-R1]'),
  });
  const first = run(SCRIPT, { dir: notRequired });
  assert.equal(first.code, 0, first.stderr);
  assert.match(first.stdout, /0001-a \[done\] 1\/1 requirements have tests/);
  assert.doesNotMatch(first.stdout, /warning/);

  const tagged = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'done', [R1, superseded]),
    'specs/0001-a/tasks.md': '- [x] **T1** (R1) Do it — done when: done\n',
    'test/a.test.ts': testFile('[0001-R1]', '[0001-R2]'),
  });
  const second = run(SCRIPT, { dir: tagged });
  assert.equal(second.code, 0, second.stderr);
});

test('example lines inside HTML comments are ignored', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'tasks', [
      '<!--',
      '- **R1** WHEN example, THE SYSTEM SHALL example.',
      '- **R5** WHEN example, THE SYSTEM SHALL example.',
      '-->',
      R1,
    ]),
    'specs/0001-a/tasks.md':
      '<!--\n- [ ] **T9** (R9) Example — done when: never\n-->\n- [ ] **T1** (R1) Do it — done when: done\n',
  });
  const { code, stdout, stderr } = run(SCRIPT, { dir });
  assert.equal(code, 0, stderr);
  assert.doesNotMatch(stdout, /R5/);
  assert.doesNotMatch(stdout, /warning/);
});

test('duplicate requirement exits 1', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'requirements', [R1, R1]),
  });
  const { code, stderr } = run(SCRIPT, { dir });
  assert.equal(code, 1);
  assert.match(stderr, /error: .*R1 is defined more than once/);
});

test('missing status exits 1', (t) => {
  const dir = tempProject(t, { 'specs/0001-a/requirements.md': requirements('0001', '', [R1]) });
  const { code, stderr } = run(SCRIPT, { dir });
  assert.equal(code, 1);
  assert.match(stderr, /error: .*missing status/);
});

test('the id filter checks only that spec and its tags', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'requirements', [R1]),
    'specs/0002-b/requirements.md': requirements('0002', '', [R1]),
    'test/a.test.ts': testFile('[0002-R9]'),
  });
  assert.equal(run(SCRIPT, { dir }).code, 1);

  const { code, stdout, stderr } = run(SCRIPT, { dir, args: ['0001'] });
  assert.equal(code, 0, stderr);
  assert.match(stdout, /0001-a/);
  assert.doesNotMatch(stdout, /0002-b/);

  assert.equal(run(SCRIPT, { dir, args: ['0002'] }).code, 1);
});

test('an id filter that matches no spec exits 1', (t) => {
  const dir = tempProject(t, {
    'specs/0001-a/requirements.md': requirements('0001', 'requirements', [R1]),
  });
  const { code, stderr } = run(SCRIPT, { dir, args: ['0099'] });
  assert.equal(code, 1);
  assert.match(stderr, /no spec with id 0099/);
});
