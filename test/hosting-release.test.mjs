import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCKED_HEADERS, releaseIssues } from '../scripts/check-hosting-release.mjs';

const evidence = () => {
  const headers = Object.fromEntries(LOCKED_HEADERS.map((h) => [h,'present']));
  return {
    candidate:{project:'mexty101',site:'mexty',baselineRelease:'10af14',headers:{...headers}},
    currentRelease:'10af14', liveHeaders:headers,
    paths:['index.html','env.js','assets/app-hash1234.js'],
    runtime:{present:true,nonempty:true,matchesLive:true},
  };
};
test('accepts an exact reviewed Mexty candidate', () => assert.deepEqual(releaseIssues(evidence()), []));
test('rejects wrong Firebase site and stale rollback baseline', () => {
  const e=evidence(); e.candidate.site='mexty101'; e.candidate.baselineRelease='abcdef';
  assert.equal(releaseIssues(e).length,2);
});
test('blocks missing or changed runtime settings and omitted security headers', () => {
  const e=evidence(); e.runtime.matchesLive=false; delete e.candidate.headers['content-security-policy'];
  assert.equal(releaseIssues(e).length,2);
  e.paths.pop(); e.paths.pop();
  assert.match(releaseIssues(e).join(' '),/does not include env\.js/);
});
test('rejects source maps, hidden env files, credentials, and test source', () => {
  for (const name of ['assets/app.js.map','.env','client/private.p8','test/smoke.mjs']) {
    const e=evidence(); e.paths.push(name); assert.equal(releaseIssues(e).length,1);
  }
});

test('allows only the exact Firebase script origin when popup compatibility is explicitly selected', () => {
  const e=evidence();
  e.liveHeaders['content-security-policy']="script-src 'self'; frame-ancestors 'none'";
  e.candidate.headers['content-security-policy']="script-src 'self' https://apis.google.com; frame-ancestors 'none'";
  assert.equal(releaseIssues(e).length,1);
  e.candidate.firebasePopupLoader=true;
  assert.deepEqual(releaseIssues(e),[]);
  e.candidate.headers['content-security-policy']="script-src 'self' https://apis.google.com; frame-ancestors *";
  assert.equal(releaseIssues(e).length,1);
});
