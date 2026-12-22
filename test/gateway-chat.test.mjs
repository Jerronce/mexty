import test from 'node:test';import assert from 'node:assert/strict';import {sendGatewayPrompt} from '../src/services/gatewayChat.mjs';
test('guest requests use the quota gateway without old model context, private history or identity headers',async()=>{
 let seen;const reply=await sendGatewayPrompt('Public products',{guestEndpoint:'/api/mexty/guest',transport:async(url,opts)=>{seen={url,opts,body:JSON.parse(opts.body)};return Response.json({reply:'A fixture public answer',remaining:2});}});assert.equal(reply,'A fixture public answer');assert.equal(seen.opts.credentials,'same-origin');assert.equal(seen.opts.headers.Authorization,undefined);assert.deepEqual(Object.keys(seen.body).sort(),['prompt','requestId']);assert.equal(seen.opts.redirect,'error');
});
test('the fourth guest request prompts sign-in and missing backend configuration has no legacy fallback',async()=>{
 await assert.rejects(sendGatewayPrompt('Hello',{guestEndpoint:'/api/mexty/guest',transport:async()=>Response.json({error:'sign_in_required'},{status:429})}),e=>e.code==='sign_in_required');
 await assert.rejects(sendGatewayPrompt('Hello',{transport:()=>{throw Error('Must not call');}}));
});
