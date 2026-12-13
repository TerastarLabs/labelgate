import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac, generateKeyPairSync} from 'node:crypto';
import worker, {reposToSync, checksPull} from '../src/index.tsx';
import {defaultLabels} from '../src/scheme.js';

const {privateKey} = generateKeyPairSync('rsa', {modulusLength: 2048, privateKeyEncoding: {type: 'pkcs8', format: 'pem'}, publicKeyEncoding: {type: 'spki', format: 'pem'}});
const env = {APP_ID: '42', PRIVATE_KEY: privateKey, WEBHOOK_SECRET: 'shh'};

function delivery(body, event, secret = 'shh') {
  const text = JSON.stringify(body);
  const signature = `sha256=${createHmac('sha256', secret).update(text).digest('hex')}`;
  return new Request('https://worker.example/webhook', {method: 'POST', body: text, headers: {'x-github-event': event, 'x-hub-signature-256': signature}});
}

/** Fakes GitHub: `labels` are the repo's labels, `prLabels` the PR's, `configs` the config text per ref ('' = default branch). */
function fakeGitHub(t, {labels = [], prLabels = [], configs = {}, errors = {}} = {}) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const {pathname: path, searchParams} = new URL(url);
    const body = init.body && JSON.parse(init.body);
    calls.push({path, method: init.method, body, auth: init.headers.authorization});
    if (errors[path]) return Response.json({message: 'boom'}, {status: errors[path]});
    if (path.endsWith('/access_tokens')) return Response.json({token: 'installation-token'});
    if (path.endsWith('/contents/.github/labelgate.yaml')) {
      const text = configs[searchParams.get('ref') ?? ''];
      return text === undefined ? Response.json({message: 'Not Found'}, {status: 404}) : Response.json({type: 'file', content: btoa(text)});
    }
    if (/\/issues\/\d+\/labels$/.test(path)) return Response.json(prLabels.map((name) => ({name})));
    if (path === '/repos/o/r/labels' && init.method === 'GET') return Response.json(searchParams.get('page') === '1' ? labels : []);
    if (path === '/repos/o/r/labels' && init.method === 'POST') return Response.json(body, {status: 201});
    if (path.startsWith('/repos/o/r/labels/') && init.method === 'PATCH') return Response.json(body);
    if (path.startsWith('/repos/o/r/statuses/')) return Response.json(body, {status: 201});
    return Response.json({message: `unexpected ${init.method} ${path}`}, {status: 500});
  });
  return calls;
}

const pullPayload = (action = 'labeled') => ({
  action, installation: {id: 9}, repository: {full_name: 'o/r'},
  pull_request: {number: 7, head: {sha: 'head'}, base: {ref: 'main'}, labels: []}
});
const statuses = (calls) => calls.filter((c) => c.path.startsWith('/repos/o/r/statuses/'));

test('rejects bad signatures and ignores unrelated events', async (t) => {
  const calls = fakeGitHub(t);
  assert.equal((await worker.fetch(delivery(pullPayload(), 'pull_request', 'wrong'), env)).status, 401);
  assert.equal((await worker.fetch(delivery({action: 'closed', pull_request: {}}, 'pull_request'), env)).status, 202);
  assert.equal((await worker.fetch(delivery({action: 'edited', changes: {title: {}}}, 'pull_request'), env)).status, 202);
  assert.equal(calls.length, 0);
});

test('the default scheme blocks idea and needs- labels', async (t) => {
  const calls = fakeGitHub(t, {prLabels: ['idea', 'needs-alpha', 'alpha']});
  const response = await worker.fetch(delivery(pullPayload(), 'pull_request'), env);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'failure: Blocked by 2 labels: idea, needs-alpha');
  const [status] = statuses(calls);
  assert.equal(status.path, '/repos/o/r/statuses/head');
  assert.deepEqual(status.body, {state: 'failure', context: 'Label gate', description: 'Blocked by 2 labels: idea, needs-alpha'});
  assert.equal(status.auth, 'Bearer installation-token');
  assert.ok(calls.some((c) => c.path.endsWith('/contents/.github/labelgate.yaml')));
});

test('no blocking labels passes; a base-branch config can change what blocks', async (t) => {
  const calls = fakeGitHub(t, {prLabels: ['needs-alpha', 'do-not-merge'], configs: {main: 'block: ["do-not-merge"]'}});
  const response = await worker.fetch(delivery(pullPayload('synchronize'), 'pull_request'), {...env, STATUS_CONTEXT: 'Labels'});
  assert.equal(await response.text(), 'failure: Blocked by do-not-merge');
  assert.equal(statuses(calls)[0].body.context, 'Labels');
  const clean = fakeGitHub(t, {prLabels: ['alpha']});
  await worker.fetch(delivery(pullPayload('opened'), 'pull_request'), env);
  assert.deepEqual(statuses(clean)[0].body.state, 'success');
});

test('an invalid config publishes an error status and fails the delivery', async (t) => {
  const calls = fakeGitHub(t, {prLabels: [], configs: {main: 'lables: {}'}});
  const response = await worker.fetch(delivery(pullPayload(), 'pull_request'), env);
  assert.equal(response.status, 502);
  const [status] = statuses(calls);
  assert.equal(status.body.state, 'error');
  assert.match(status.body.description, /unknown config key: lables/);
  assert.ok(status.body.description.length <= 140);
});

test('installing the app creates the default labels and leaves other labels alone', async (t) => {
  const calls = fakeGitHub(t, {labels: [{name: 'alpha', color: '000000', description: 'deploy'}, {name: 'Idea', color: 'c5def5', description: defaultLabels.idea.description}]});
  const response = await worker.fetch(delivery({action: 'created', installation: {id: 9}, repositories: [{full_name: 'o/r'}]}, 'installation'), env);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), `o/r: created ${Object.keys(defaultLabels).length - 1}, updated 1`);
  const created = calls.filter((c) => c.method === 'POST' && c.path === '/repos/o/r/labels').map((c) => c.body.name);
  assert.deepEqual(created, Object.keys(defaultLabels).filter((n) => n !== 'idea'));
  const [rename] = calls.filter((c) => c.method === 'PATCH');
  assert.equal(rename.path, '/repos/o/r/labels/Idea');
  assert.equal(rename.body.new_name, 'idea');
  assert.ok(!calls.some((c) => c.method === 'DELETE' || c.path.includes('/labels/alpha')));
});

test('a complete config drives sync and leaves omitted labels alone', async (t) => {
  const calls = fakeGitHub(t, {
    labels: [{name: 'on hold', color: 'ffffff', description: ''}, {name: 'wontfix', color: 'ffffff', description: ''}],
    configs: {'': 'labels:\n  on hold: {color: fbca04}'}
  });
  const push = {ref: 'refs/heads/main', installation: {id: 9}, repository: {full_name: 'o/r', default_branch: 'main'}, commits: [{added: [], modified: ['.github/labelgate.yaml'], removed: []}]};
  const response = await worker.fetch(delivery(push, 'push'), env);
  assert.equal(await response.text(), 'o/r: created 0, updated 1');
  assert.deepEqual(calls.filter((c) => c.method === 'PATCH').map((c) => [c.path, c.body.color]), [['/repos/o/r/labels/on%20hold', 'fbca04']]);
  assert.deepEqual(calls.filter((c) => c.method === 'DELETE').map((c) => c.path), []);
});

test('only config changes on the default branch and new installations trigger a sync', () => {
  const repo = {full_name: 'o/r', default_branch: 'main'};
  const commits = [{added: [], modified: ['.github/labelgate.yaml'], removed: []}];
  assert.deepEqual(reposToSync('push', {ref: 'refs/heads/main', repository: repo, commits}), ['o/r']);
  assert.deepEqual(reposToSync('push', {ref: 'refs/heads/feature', repository: repo, commits}), []);
  assert.deepEqual(reposToSync('push', {ref: 'refs/heads/main', repository: repo, commits: [{added: ['README.md'], modified: [], removed: []}]}), []);
  assert.deepEqual(reposToSync('installation_repositories', {action: 'added', repositories_added: [{full_name: 'o/a'}, {full_name: 'o/b'}]}), ['o/a', 'o/b']);
  assert.deepEqual(reposToSync('installation_repositories', {action: 'removed', repositories_removed: [{full_name: 'o/a'}]}), []);
  assert.equal(checksPull('pull_request', {action: 'unlabeled'}), true);
  assert.equal(checksPull('pull_request', {action: 'edited', changes: {base: {}}}), true);
  assert.equal(checksPull('issues', {action: 'labeled'}), false);
});

test('a failed sync is reported so the delivery can be redelivered', async (t) => {
  fakeGitHub(t, {errors: {'/repos/o/r/labels': 403}});
  const response = await worker.fetch(delivery({action: 'created', installation: {id: 9}, repositories: [{full_name: 'o/r'}]}, 'installation'), env);
  assert.equal(response.status, 502);
  assert.match(await response.text(), /o\/r: failed: GET \/repos\/o\/r\/labels/);
});

test('an empty config file suppresses defaults on installation', async (t) => {
  const calls = fakeGitHub(t, {configs: {'': ''}});
  const response = await worker.fetch(delivery({action: 'created', installation: {id: 9}, repositories: [{full_name: 'o/r'}]}, 'installation'), env);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'o/r: created 0, updated 0');
  assert.ok(!calls.some(c => ['POST', 'PATCH', 'DELETE'].includes(c.method) && c.path.includes('/labels')));
});

test('on-hold blocks with the shared scheme', async (t) => {
  const calls = fakeGitHub(t, {prLabels: ['on-hold']});
  await worker.fetch(delivery(pullPayload(), 'pull_request'), env);
  assert.equal(statuses(calls)[0].body.state, 'failure');
  assert.equal(statuses(calls)[0].body.description, 'Blocked by on-hold');
});

test('Ownergate human-review markers pass Labelgate while unfinished work still blocks', async (t) => {
  for (const marker of ['needs-human', 'NEEDS-HUMAN']) {
    const calls = fakeGitHub(t, {prLabels: [marker]});
    await worker.fetch(delivery(pullPayload(), 'pull_request'), env);
    assert.equal(statuses(calls)[0].body.state, 'success');
  }
  const calls = fakeGitHub(t, {prLabels: ['needs-human', 'needs-alpha']});
  await worker.fetch(delivery(pullPayload(), 'pull_request'), env);
  assert.equal(statuses(calls)[0].body.description, 'Blocked by needs-alpha');
});

test('base-branch ignore config controls the published status', async (t) => {
  const calls = fakeGitHub(t, {prLabels: ['needs-human'], configs: {main: 'block: ["needs-*"]\nignore: ["needs-human"]'}});
  await worker.fetch(delivery(pullPayload(), 'pull_request'), env);
  assert.equal(statuses(calls)[0].body.state, 'success');
});
