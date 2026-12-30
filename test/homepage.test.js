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

test('the app navigation matches the Terastar Labs directory and marks Labelgate as current', async () => {
  const response = await worker.fetch(new Request('https://labelgate.example/'));
  const html = await response.text();
  const family = html.match(/<div class="family">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(family);
  assert.match(family, /Terastar Labs\s*<svg\b[^>]*aria-hidden="true"[^>]*>\s*<path\b/);
  assert.deepEqual([...family.matchAll(/href="([^"]+)"/g)].map(match => match[1]), [
    'https://terastar.net/',
    'https://focusvigil.com/',
    'https://labelgate.terastar.net/',
    'https://ownergate.terastar.net/',
    'https://linegate.terastar.net/',
  ]);
  assert.equal(family.match(/aria-current=/g)?.length, 1);
  assert.match(family, /aria-current="page">Labelgate</);
  assert.match(html, /--labelgate:#75edbd/);
  assert.match(html, /--accent:var\(--labelgate\)/);
  assert.match(html, /fill%3D%22%2375edbd%22/);
});
