import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const site = 'https://mexty.praetechnologies.online';
function fixture(response = new Response('asset', { headers: {'content-type':'text/javascript'} }), { failStorage = false } = {}) {
  const handlers = {}; const removed = []; const stored = [];
  runInNewContext(sw, {
    URL, self: { location: {origin: site}, skipWaiting: async () => {}, clients:{claim: async () => {}},
      addEventListener: (key, listener) => { handlers[key] = listener; } },
    caches: {keys:async () => ['unrelated','mexty-pwa-v1','mexty-public-assets-v2'],
      delete:async (name) => { removed.push(name); },
      open:async () => {
        if (failStorage) throw Error('storage unavailable');
        return {match:async () => undefined, put:async (req) => { stored.push(req.url); }};
      }},
    fetch: async () => response,
  });
  return {handlers,removed,stored, request(path, fields = {}) {
    let intercepted;
    handlers.fetch({request:{url: new URL(path, site).href, method:'GET', mode:'cors', destination:'script', headers:new Headers(), ...fields},
      respondWith: (val) => { intercepted = val; }});
    return intercepted;
  }};
}

test('does not intercept runtime config, pages, identity, APIs or authenticated requests', () => {
  const f = fixture();
  for (const path of ['/env.js','/','/api/chat','/__/auth/handler','/auth/callback','/assets/index-abcdAB12.js?q=user','https://other.example/assets/index-abcdAB12.js']) {
    assert.equal(f.request(path), undefined, path);
  }
  assert.equal(f.request('/assets/index-abcdAB12.js',{headers:new Headers({authorization:'Bearer synthetic'})}),undefined);
  assert.equal(f.request('/assets/index-abcdAB12.js',{method:'POST'}),undefined);
  assert.equal(f.request('/assets/index-abcdAB12.js',{mode:'navigate'}),undefined);
});
test('caches a public fingerprinted script, but never HTML or private/no-store responses', async () => {
  const file = '/assets/index-abcdAB12.js';
  const good = fixture(); assert.ok((await good.request(file)).ok);
  assert.deepEqual(good.stored, [site + file]);
  for (const headers of [{'cache-control':'private'}, {'cache-control':'no-store'}, {'content-type':'text/html; charset=utf-8'}]) {
    const blocked = fixture(new Response('not an asset', {headers}));
    assert.ok((await blocked.request(file)).ok);
    assert.deepEqual(blocked.stored,[]);
  }
});
test('activation only clears Mexty’s old broad cache', async () => {
  const f = fixture(); let cleanup;
  f.handlers.activate({waitUntil:(promise) => {cleanup=promise;}});
  await cleanup;
  assert.deepEqual(f.removed,['mexty-pwa-v1']);
});

test('blocked browser storage cannot stop public assets loading', async () => {
  const f = fixture(undefined, {failStorage:true});
  assert.equal((await f.request('/assets/index-abcdAB12.js')).status, 200);
  assert.deepEqual(f.stored, []);
});
