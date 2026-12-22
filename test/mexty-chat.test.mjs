import test from 'node:test';
import assert from 'node:assert/strict';
import { sendPublicPrompt } from '../src/services/mextyChatTransport.mjs';

const endpoint = 'https://fixture.invalid/api/ai/process';
const prompt = (content) => ({role:'user',content});
test('sends real natural language prompts through the existing transport without account cookies or internal context', async () => {
  const sample = 'Which product would help me practice a Python interview?';
  let seen;
  const transport = async (url, request) => {
    seen = {url,request,body:JSON.parse(request.body)};
    return Response.json({response:'Use PraeHire to practice your interview.'});
  };
  assert.equal(await sendPublicPrompt([{role:'system',content:'INTERNAL FIXTURE'}, prompt(sample)],{endpoint,transport}), 'Use PraeHire to practice your interview.');
  assert.equal(seen.url,endpoint);
  assert.equal(seen.request.credentials,'omit');
  assert.equal(seen.body.origin,'mexty');
  assert.equal(seen.body.task,'digital-twin-chat');
  assert.ok(seen.body.prompt.endsWith(sample));
  assert.deepEqual(seen.body.history,[]);
  assert.doesNotMatch(JSON.stringify(seen.body),/INTERNAL FIXTURE/);
});
test('bounds browser-provided history and prompt length', async () => {
  const history = Array.from({length:20}, () => prompt('x'.repeat(2000)));
  await sendPublicPrompt([...history,prompt('q'.repeat(2000))], {endpoint,transport:async (_, req) => {
    const b=JSON.parse(req.body);
    assert.equal(b.history.length,10);
    assert.ok(b.history.every(m=>m.content.length===1200));
    assert.equal(b.prompt.split('Visitor prompt:\n').at(-1).length,1200);
    return Response.json({response:'ok'});
  }});
});
test('an outage, empty answer or permission failure never returns a scripted response', async () => {
  for (const result of [new Response('unavailable',{status:503}), Response.json({response:' '}), new Response('unauthorized',{status:401})]) {
    await assert.rejects(sendPublicPrompt([prompt('Who is Jerry?')], {endpoint,transport:async()=>result}));
  }
});
