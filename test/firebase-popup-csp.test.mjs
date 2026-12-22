import test from 'node:test';
import assert from 'node:assert/strict';
import { withFirebasePopupLoader } from '../scripts/firebase-popup-csp.mjs';

test('adds only Firebase’s documented Google loader host to script-src',()=>{
  const original="default-src 'self'; script-src 'self' https://browser.sentry-cdn.com; frame-ancestors 'none'; connect-src 'self'";
  const candidate=withFirebasePopupLoader(original);
  assert.equal(candidate,original.replace("https://browser.sentry-cdn.com;","https://browser.sentry-cdn.com https://apis.google.com;"));
  assert.equal(withFirebasePopupLoader(candidate),candidate);
});
test('rejects ambiguous CSP, deny-all script policy and header injection',()=>{
  for(const csp of [
    "default-src 'self'",
    "script-src 'self'; script-src 'self'",
    "script-src 'self'; script-src-elem 'none'",
    "script-src 'none'",
    "script-src 'self'\nX-Attacker: 1",
  ]) assert.throws(()=>withFirebasePopupLoader(csp));
});
