import {createMextyGuestAdmission} from '../server-contract/guest-allowance.mjs';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';

const token=()=>randomBytes(24).toString('base64url');
function fixture(){
  const rows=new Map(); let tail=Promise.resolve();
  const admission=createMextyGuestAdmission({
    transaction(key,change){
      const result=tail.then(async()=>{await Promise.resolve();const decision=change(rows.get(key));rows.set(key,decision.value);return decision.result;});
      tail=result.catch(()=>{});return result;
    },
    hashingKey:randomBytes(32),
  });
  return {admission,rows};
}
test('concurrent guest prompts have exactly three admissions; a fourth needs authentication',async()=>{
  const {admission}=fixture(); const verifiedGuestSession=token();
  const decisions=await Promise.all(Array.from({length:12},()=>admission({verifiedGuestSession,requestId:token()})));
  assert.equal(decisions.filter(x=>x.admitted).length,3);
  assert.ok(decisions.filter(x=>!x.admitted).every(x=>x.reason==='sign_in_required'));
});
test('duplicate request cannot be used to invoke the model again or use another free prompt',async()=>{
  const {admission}=fixture();const x={verifiedGuestSession:token(),requestId:token()};
  const pair=await Promise.all([admission(x),admission(x)]);
  assert.deepEqual(pair,[{admitted:true,remaining:2},{admitted:false,reason:'duplicate',remaining:2}]);
});
test('separate sessions are isolated, and persisted rows do not expose raw sessions or request IDs',async()=>{
  const {admission,rows}=fixture();const a={verifiedGuestSession:token(),requestId:token()};
  const b={verifiedGuestSession:token(),requestId:a.requestId};
  assert.equal((await admission(a)).remaining,2);
  assert.equal((await admission(b)).remaining,2);
  const stored=JSON.stringify([...rows]);
  assert.ok(![a.verifiedGuestSession,b.verifiedGuestSession,a.requestId].some(t=>stored.includes(t)));
});
test('unverified identifiers and corrupt or unavailable storage do not bypass the limit',async()=>{
  const {admission,rows}=fixture();const x={verifiedGuestSession:token(),requestId:token()};
  assert.throws(()=>admission({verifiedGuestSession:'guess',requestId:token()}));
  await admission(x);
  const doc=[...rows.keys()][0]; rows.set(doc,{requests:['tampered']});
  await assert.rejects(admission(x),/invalid/);
  const down=createMextyGuestAdmission({hashingKey:randomBytes(32),transaction:async()=>{throw Error('unavailable');}});
  await assert.rejects(down(x),/unavailable/);
});
