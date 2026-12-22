import test from 'node:test';
import assert from 'node:assert/strict';
import { availableXR, requestImmersiveSession } from '../src/services/xrCapabilities.mjs';
test('insecure or ordinary browsers retain 2D without asking permission', async () => {
  assert.deepEqual(await availableXR(undefined, true), []);
  assert.deepEqual(await availableXR({isSessionSupported() { throw new Error('must not call'); }}, false), []);
});
test('VR and AR are detected independently', async () => {
  assert.deepEqual(await availableXR({isSessionSupported: async mode => mode === 'immersive-vr'}, true), ['immersive-vr']);
  assert.deepEqual(await availableXR({isSessionSupported: async mode => mode === 'immersive-ar'}, true), ['immersive-ar']);
});
test('permission/probe errors do not remove the other supported mode', async () => {
  assert.deepEqual(await availableXR({async isSessionSupported(mode) {
    if (mode === 'immersive-vr') throw Error('blocked');
    return true;
  }}, true), ['immersive-ar']);
});
test('starts a real session directly and only requests DOM overlay for AR', async () => {
  const calls = []; const session = {}; const overlay = {};
  const xr = {requestSession: (mode, options) => { calls.push([mode, options]); return Promise.resolve(session); }};
  const start = requestImmersiveSession(xr, 'immersive-ar', overlay);
  assert.deepEqual(calls[0], ['immersive-ar', { optionalFeatures:['local-floor','dom-overlay'], domOverlay:{root:overlay} }]);
  assert.equal(await start, session);
  await requestImmersiveSession(xr, 'immersive-vr', overlay);
  assert.deepEqual(calls[1], ['immersive-vr', { optionalFeatures:['local-floor'] }]);
  assert.throws(() => requestImmersiveSession(xr, 'inline', overlay), TypeError);
  assert.equal(calls.length, 2);
});
