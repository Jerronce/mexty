import assert from 'node:assert/strict';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { buildHostingOverlay, sha } from '../scripts/stage-hosting-overlay.mjs';

const index = Buffer.from('<script src="/env.js"></script><script type="module" src="/assets/app-public.js"></script>');
const versionName = 'sites/mexty/versions/10af14a98765';
const runtimeHash = 'f'.repeat(64);
const oldIndexHash = '9'.repeat(64);
const oldAsset = '/assets/old-public.js';
const oldAssetHash = '8'.repeat(64);
const csp = "default-src 'self'; script-src 'self'; object-src 'none'";
const header = {
 'Content-Security-Policy': csp,
 'Strict-Transport-Security': 'max-age=31536000',
 'X-Content-Type-Options': 'nosniff',
 'X-Frame-Options': 'DENY',
 'Referrer-Policy': 'strict-origin-when-cross-origin',
 'Permissions-Policy': 'microphone=(self)',
};
const entry = (path,hash) => ({path,hash,status:'ACTIVE'});
const fixture = () => ({
 requestedProject:'mexty101',
 site:{name:'projects/mexty101/sites/mexty',defaultUrl:'https://mexty.web.app'},
 channel:{name:'sites/mexty/channels/live',release:{version:{name:versionName}}},
 version:{name:versionName,status:'FINALIZED',fileCount:'3',config:{
  cleanUrls:false,
  headers:[{glob:'**',headers:{...header}},{glob:'/assets/**',headers:{'Cache-Control':'max-age=3600'}}],
  rewrites:[{glob:'**',path:'/index.html'}],
  redirects:[{glob:'/legacy-home',location:'/',statusCode:301}],
 }},
 filePages:[{files:[entry('/env.js',runtimeHash),entry('/index.html',oldIndexHash)],nextPageToken:'next'},
 {files:[entry(oldAsset,oldAssetHash)]}],
});
const assets = () => new Map([['/index.html',index],['/assets/app-public.js',Buffer.from('export default 1;')]]);

test('keeps real runtime and all previous paths by hash without needing their bytes; packs only new app bytes', () => {
 const original=fixture();
 const {plan,compressed}=buildHostingOverlay(original,assets());
 assert.equal(plan.rollbackVersion,versionName);
 assert.equal(plan.files['/env.js'],runtimeHash);
 assert.equal(plan.files[oldAsset],oldAssetHash);
 assert.deepEqual(plan.config,original.version.config);
 assert.notStrictEqual(plan.config,original.version.config);
 assert.equal(compressed.size,2);
 assert.deepEqual(gunzipSync(compressed.get(plan.files['/index.html'])),index);
 for(const [hash,byte] of compressed) assert.equal(sha(byte),hash);
});
test('popup compatibility opt-in can change only the verified global CSP', () => {
 const {plan}=buildHostingOverlay(fixture(),assets(),{popupLoader:true});
 const expected=fixture().version.config;
 expected.headers[0].headers['Content-Security-Policy']=csp.replace("script-src 'self'","script-src 'self' https://apis.google.com");
 assert.deepEqual(plan.config,expected);
});
test('wrong site, preview channel, unfinalized or stale version fail before staging', () => {
 for(const mutate of [e=>e.site.name='projects/mexty101/sites/mexty101',e=>e.channel.name='sites/mexty/channels/preview',e=>e.version.status='CREATED',e=>e.channel.release.version.name='sites/mexty/versions/8fabcdef0123']) {
  const e=fixture(); mutate(e);
  assert.throws(()=>buildHostingOverlay(e,assets()),/finalized live/);
 }
});
test('missing pages, duplicate records, wrong file counts and missing runtime are rejected', () => {
 const partial=fixture(); partial.filePages.pop();
 assert.throws(()=>buildHostingOverlay(partial,assets()),/pagination/);
 const duplicate=fixture(); duplicate.filePages[1].files.push(entry('/index.html',oldIndexHash));
 assert.throws(()=>buildHostingOverlay(duplicate,assets()),/duplicate/);
 const wrongCount=fixture(); wrongCount.version.fileCount='4';
 assert.throws(()=>buildHostingOverlay(wrongCount,assets()),/file count/);
 const runtime=fixture(); runtime.filePages[0].files[0].path='/other.js';
 assert.throws(()=>buildHostingOverlay(runtime,assets()),/runtime asset/);
});
test('rejects local env.js overwrite and other unexpected assets', () => {
 for(const path of ['/env.js','/assets/key.pem','/assets/logic.js.map','/notes.txt','/assets/../index.html']) {
  const a=assets(); a.set(path,Buffer.from('test only'));
  assert.throws(()=>buildHostingOverlay(fixture(),a),/Unexpected local/);
 }
 const a=assets(); a.set('/index.html',Buffer.from('<script src="/assets/app-public.js"></script>'));
 assert.throws(()=>buildHostingOverlay(fixture(),a),/retained runtime/);
 const missing=assets(); missing.delete('/assets/app-public.js');
 assert.throws(()=>buildHostingOverlay(fixture(),missing),/missing versioned build assets/);
});
test('security headers must be fully present and unambiguous', () => {
 const e=fixture(); delete e.version.config.headers[0].headers['X-Frame-Options'];
 assert.throws(()=>buildHostingOverlay(e,assets()),/x-frame-options/);
 const d=fixture(); d.version.config.headers[0].headers['content-security-policy']=csp;
 assert.throws(()=>buildHostingOverlay(d,assets(),{popupLoader:true}),/content-security-policy/);
});
