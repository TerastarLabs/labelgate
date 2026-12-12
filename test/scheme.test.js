import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse} from 'yaml';
import {resolveConfig, defaultLabels, matches, blockingLabels, plan, statusDescription} from '../src/scheme.js';

const names = (scheme) => scheme.labels.map((l) => l.name);

test('no config gives the default scheme and blocks needs- labels', () => {
  const scheme = resolveConfig(undefined);
  assert.deepEqual(names(scheme), Object.keys(defaultLabels));
  assert.deepEqual(scheme.block, ['needs-*']);
  assert.deepEqual(scheme.remove, []);
  assert.ok(scheme.labels.every((l) => /^[0-9a-f]{6}$/.test(l.color)));
});

test('config overrides merge with defaults by name', () => {
  const scheme = resolveConfig(parse(`
labels:
  Needs-Alpha: {color: "#FBCA04"}
  needs-design: {color: d93f0b, description: Needs a design decision}
  stale: false
remove: [wontfix]
`));
  const alpha = scheme.labels.find((l) => l.name === 'Needs-Alpha');
  assert.deepEqual(alpha, {name: 'Needs-Alpha', color: 'fbca04', description: defaultLabels['needs-alpha'].description});
  assert.ok(names(scheme).includes('needs-design'));
  assert.ok(!names(scheme).includes('stale'));
  assert.ok(!names(scheme).includes('needs-alpha'));
  assert.deepEqual(scheme.remove, ['wontfix']);
});

test('defaults: false starts from an empty scheme; numeric colors are read as hex digits', () => {
  const scheme = resolveConfig(parse('defaults: false\nlabels:\n  bug: {color: 123456}\nblock: ["do-not-merge", "needs-*"]'));
  assert.deepEqual(scheme.labels, [{name: 'bug', color: '123456', description: ''}]);
  assert.deepEqual(scheme.block, ['do-not-merge', 'needs-*']);
});

test('invalid configs name the problem', () => {
  assert.throws(() => resolveConfig([]), /mapping/);
  assert.throws(() => resolveConfig({lables: {}}), /unknown config key: lables/);
  assert.throws(() => resolveConfig({labels: {x: {color: 'red'}}}), /six-digit hex/);
  assert.throws(() => resolveConfig({labels: {x: {}}}), /six-digit hex/);
  assert.throws(() => resolveConfig({labels: {x: {color: 'ffffff', colour: 'x'}}}), /unknown key colour/);
  assert.throws(() => resolveConfig({labels: {x: false}}), /not a default label/);
  assert.throws(() => resolveConfig({labels: {x: {color: 'ffffff', description: 'd'.repeat(101)}}}), /longer than 100/);
  assert.throws(() => resolveConfig({remove: ['Idea']}), /also in the label scheme/);
  assert.throws(() => resolveConfig({block: 'needs-*'}), /list of non-empty strings/);
  assert.throws(() => resolveConfig({defaults: 'no'}), /true or false/);
});

test('block patterns match case-insensitively with * wildcards only', () => {
  assert.equal(matches('Needs-Alpha', 'needs-*'), true);
  assert.equal(matches('need-hardware', 'needs-*'), false);
  assert.equal(matches('xneeds-a', 'needs-*'), false);
  assert.equal(matches('a.b', 'a?b'), false);
  assert.deepEqual(blockingLabels(['idea', 'needs-alpha', 'alpha', 'NEEDS-hardware'], ['needs-*']), ['needs-alpha', 'NEEDS-hardware']);
});

test('the sync plan creates, updates and removes only what the scheme names', () => {
  const scheme = resolveConfig({defaults: false, labels: {idea: {color: 'c5def5', description: 'An idea'}, 'needs-alpha': {color: 'd93f0b'}, stale: {color: 'cfd3d7'}}, remove: ['wontfix']});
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
  assert.deepEqual(result.remove, ['WONTFIX']);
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
