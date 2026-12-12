import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.tsx';

test('the worker serves the homepage with the default scheme and a post-install checklist', async () => {
  const response = await worker.fetch(new Request('https://labelgate.example/'));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
  const html = await response.text();
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<h1>Labels that say why a PR waits\.<\/h1>/);
  assert.match(html, /background:#d93f0b"><\/span><div><b>needs-alpha</);
  assert.match(html, /href="https:\/\/github.com\/apps\/terastarlabs-labelgate\/installations\/new"/);
  assert.doesNotMatch(html, /Labelgate installed/);
  const installed = await (await worker.fetch(new Request('https://labelgate.example/?setup_action=install&installation_id=5'))).text();
  assert.match(installed, /Labelgate installed/);
  assert.equal((await worker.fetch(new Request('https://labelgate.example/nope'))).status, 404);
});
