import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse} from 'yaml';
import {resolveConfig, defaultLabels, defaultBlock, matches, blockingLabels, plan, statusDescription} from '../src/scheme.js';

const names = (scheme) => scheme.labels.map((l) => l.name);

test('no config uses the labels and blocking patterns from the shared scheme', () => {
  const scheme = resolveConfig(undefined);
  assert.deepEqual(names(scheme), Object.keys(defaultLabels));
  assert.deepEqual(scheme.block, defaultBlock);
  assert.ok(scheme.labels.every((l) => /^[0-9a-f]{6}$/.test(l.color)));
});

test('a repository config is complete and does not inherit default labels or fields', () => {
  const scheme = resolveConfig(parse('labels:\n  needs-alpha: {color: "fbca04"}'));
  assert.deepEqual(scheme.labels, [{name: 'needs-alpha', color: 'fbca04', description: ''}]);
  assert.deepEqual(scheme.block, []);
  assert.throws(() => resolveConfig({labels: {'needs-alpha': {description: 'Test'}}}), /six-digit hex/);
});

test('empty files and empty mappings do not fall back to defaults', () => {
  for (const raw of [null, {}, parse(''), {labels: {}, block: []}]) {
    assert.deepEqual(resolveConfig(raw), {labels: [], block: [], ignore: []});
  }
});

test('numeric colors are read as hex digits and custom block patterns are used', () => {
  const scheme = resolveConfig(parse('labels:\n  bug: {color: 123456}\nblock: ["do-not-merge", "needs-*"]'));
  assert.deepEqual(scheme.labels, [{name: 'bug', color: '123456', description: ''}]);
  assert.deepEqual(scheme.block, ['do-not-merge', 'needs-*']);
});

test('invalid configs name the problem', () => {
  assert.throws(() => resolveConfig([]), /mapping/);
  assert.throws(() => resolveConfig({lables: {}}), /unknown config key: lables/);
  assert.throws(() => resolveConfig({labels: {x: {color: 'red'}}}), /six-digit hex/);
  assert.throws(() => resolveConfig({labels: {x: {}}}), /six-digit hex/);
  assert.throws(() => resolveConfig({labels: {x: {color: 'ffffff', colour: 'x'}}}), /unknown key colour/);
  assert.throws(() => resolveConfig({labels: {x: false}}), /must be a mapping/);
  assert.throws(() => resolveConfig({labels: {x: {color: 'ffffff', description: 'd'.repeat(101)}}}), /longer than 100/);
  assert.throws(() => resolveConfig({remove: ['Idea']}), /unknown config key/);
  assert.throws(() => resolveConfig({block: 'needs-*'}), /list of non-empty strings/);
  assert.throws(() => resolveConfig({defaults: 'no'}), /unknown config key/);
});

test('block patterns match case-insensitively with * wildcards only', () => {
  assert.equal(matches('Needs-Alpha', 'needs-*'), true);
  assert.equal(matches('need-hardware', 'needs-*'), false);
  assert.equal(matches('xneeds-a', 'needs-*'), false);
  assert.equal(matches('a.b', 'a?b'), false);
  assert.deepEqual(blockingLabels(['idea', 'needs-alpha', 'alpha', 'NEEDS-hardware'], ['needs-*']), ['needs-alpha', 'NEEDS-hardware']);
});

test('the sync plan creates and updates named labels while leaving omitted labels alone', () => {
  const scheme = resolveConfig({labels: {idea: {color: 'c5def5', description: 'An idea'}, 'needs-alpha': {color: 'd93f0b'}, stale: {color: 'cfd3d7'}}});
  const existing = [
    {name: 'Idea', color: 'c5def5', description: 'An idea'},
    {name: 'needs-alpha', color: 'D93F0B', description: null},
    {name: 'stale', color: 'ffffff', description: ''},
    {name: 'alpha', color: '000000', description: 'deploy'},
    {name: 'WONTFIX', color: 'ffffff', description: ''}
  ];
  const result = plan(existing, scheme);
  assert.deepEqual(result.create, []);
  assert.deepEqual(result.update.map((u) => [u.from, u.name, u.color]), [['Idea', 'idea', 'c5def5'], ['stale', 'stale', 'cfd3d7']]);
  assert.deepEqual(Object.keys(result), ['create', 'update']);
  assert.deepEqual(plan([], scheme).create.map((l) => l.name), ['idea', 'needs-alpha', 'stale']);
});

test('status descriptions name the blocking labels and fit 140 characters', () => {
  assert.equal(statusDescription([]), 'No blocking labels');
  assert.equal(statusDescription(['needs-alpha']), 'Blocked by needs-alpha');
  assert.equal(statusDescription(['needs-alpha', 'needs-hardware']), 'Blocked by 2 labels: needs-alpha, needs-hardware');
  const long = statusDescription(Array.from({length: 10}, (_, i) => `needs-something-long-${i}`));
  assert.equal(long.length, 140);
  assert.ok(long.endsWith('…'));
});

test('the shared scheme delegates needs-human to Ownergate while other blockers still apply', () => {
  const scheme = resolveConfig(undefined);
  assert.deepEqual(blockingLabels(['needs-human', 'NEEDS-HUMAN'], scheme.block, scheme.ignore), []);
  assert.deepEqual(blockingLabels(['needs-human', 'needs-alpha', 'idea', 'on-hold'], scheme.block, scheme.ignore), ['needs-alpha', 'idea', 'on-hold']);
});

test('ignore patterns use case-insensitive wildcard matching and remain repository-configurable', () => {
  const scheme = resolveConfig({block: ['needs-*'], ignore: ['needs-external-*']});
  assert.deepEqual(blockingLabels(['NEEDS-external-review', 'needs-alpha'], scheme.block, scheme.ignore), ['needs-alpha']);
  const explicit = resolveConfig({block: ['needs-human']});
  assert.deepEqual(explicit.ignore, []);
  assert.deepEqual(blockingLabels(['needs-human'], explicit.block, explicit.ignore), ['needs-human']);
  assert.throws(() => resolveConfig({ignore: 'needs-human'}), /list of non-empty strings/);
});
