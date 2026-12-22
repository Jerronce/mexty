import assert from 'node:assert/strict';
import test from 'node:test';
import {createMextyGuestRoute} from '../server-contract/guest-http-route.mjs';
const origin='https://mexty.example.test';
const cookie='example.signed-cookie.with-long-id';
const session='V'.repeat(32);
const request=(n,opts={})=>new Request(origin+(opts.path??'/api/mexty/guest'),{
 method:'POST',headers:{origin,'content-type':'application/json',cookie:'__Host-mexty_guest='+cookie,...opts.headers},
 body:opts.raw??JSON.stringify(opts.body??{requestId:String(n).padStart(24,'0'),prompt:' What has Prae built? '}),
});
function setup(overrides={}){
 const seen=[];
 const rows=new Map();
 const run=createMextyGuestRoute({origin,hashingKey:Buffer.alloc(32,1),
   verifySignedGuestCookie:value=>value===cookie?session:null,
   transaction:(key,mutate)=>{const next=mutate(rows.get(key));rows.set(key,next.value);return next.result;},
   runPublicPrompt:(...args)=>{seen.push(args);return 'Only public information.';},
   ...overrides,
 });
 return {run,seen};
}

test('public route limits concurrent requests and never forwards IDs, headers or memory',async()=>{
 const {run,seen}=setup();
 const replies=await Promise.all([1,2,3,4].map(n=>run(request(n))));
 assert.deepEqual(replies.map(r=>r.status).sort(),[200,200,200,429]);
 assert.deepEqual(seen,Array.from({length:3},()=>['What has Prae built?']));
 assert.equal(replies[0].headers.get('cache-control'),'no-store');
 assert.equal((await run(request(1))).status,409);
});
test('rejects foreign origins, identity forwarding, malformed extras and oversized streams',async()=>{
 const {run,seen}=setup();
 for(const [opts,status] of [[{headers:{origin:'https://other.example.test'}},403],
   [{headers:{authorization:'Bearer fixture'}},403],
   [{headers:{cookie:'__Host-mexty_guest=untrusted.abcdefghijklmnop'}},401],
   [{headers:{cookie:'__Host-mexty_guest='+cookie+'; __Host-mexty_guest='+cookie}},401],
   [{body:{requestId:'V'.repeat(24),prompt:'public?',history:[]}},400],
   [{raw:' '.repeat(8193)},413],[{path:'/api/mexty/guest?context=private'},404]]){
   assert.equal((await run(request(1,opts))).status,status);
 }
 assert.deepEqual(seen,[]);
});
test('missing or untrusted storage/verifier fails closed and model faults reveal nothing',async()=>{
 assert.throws(()=>setup({verifySignedGuestCookie:null}));
 assert.throws(()=>setup({runPublicPrompt:null}));
 assert.throws(()=>setup({transaction:null}));
 const {run,seen}=setup({transaction:()=>{throw new Error('internal details');}});
 assert.deepEqual(await (await run(request(1))).json(),{error:'temporarily_unavailable'});
 assert.deepEqual(seen,[]);
 const failing=setup({runPublicPrompt:()=>{throw new Error('private diagnostics');}}).run;
 assert.deepEqual(await (await failing(request(1))).json(),{error:'temporarily_unavailable'});
 assert.equal((await failing(request(1))).status,409);
});
