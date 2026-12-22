import test from 'node:test';
import assert from 'node:assert/strict';
import { ownMextyConfig, enabledMextyProviders, mextyAuthMessage } from '../src/services/mextyAuthPolicy.mjs';

const own={projectId:'mexty101',apiKey:'fake-public-key',appId:'fake-app-id',authDomain:'another.firebaseapp.com',clientSecret:'unused-fake'};
test('unverified providers are off and unknown provider names cannot create login buttons',()=>{
  assert.deepEqual(enabledMextyProviders(undefined),[]);
  assert.deepEqual(enabledMextyProviders('adobe,behance,indeed,unknown,oidc.foo'),[]);
});
test('explicit opt-ins are deduplicated and put Apple ahead of other providers',()=>{
  assert.deepEqual(enabledMextyProviders('google,github, Apple ,google,X, YAHOO').map(({id})=>id),['apple','google','github','x','yahoo']);
});
test('custom and legacy authorized hosting origins use their own auth callbacks',()=>{
  const x=ownMextyConfig(own,'https://mexty.praetechnologies.online/',true);
  assert.deepEqual(x,{projectId:'mexty101',apiKey:'fake-public-key',appId:'fake-app-id',authDomain:'mexty.praetechnologies.online'});
  assert.equal(ownMextyConfig(own,'https://mexty.web.app/?flow=test',true).authDomain,'mexty.web.app');
});
test('wrong Firebase project, domain, port and insecure context fail closed',()=>{
  for (const [config,url,secure] of [
    [{...own,projectId:'praehire-ai'},'https://mexty.praetechnologies.online',true],
    [own,'https://farad.praetechnologies.online',true],
    [own,'https://mexty.praetechnologies.online:444',true],
    [own,'http://mexty.praetechnologies.online',false],
    [{...own,apiKey:''},'https://mexty.web.app',true],
  ]) assert.throws(()=>ownMextyConfig(config,url,secure));
});
test('provider or token details never appear in user error copy',()=>{
  assert.doesNotMatch(mextyAuthMessage('internal:fault:synthetic-credential'),/credential|fault/);
  assert.match(mextyAuthMessage('auth/popup-blocked'),/Continue in this browser/);
});
