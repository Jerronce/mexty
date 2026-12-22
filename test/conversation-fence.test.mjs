import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationFence} from '../src/services/conversationFence.mjs';

test('a new Mexty identity aborts and invalidates pending replies from a guest or different account',()=>{
 const f=createConversationFence();
 const first=f.start();
 assert.equal(f.switchIdentity('fixture-one'),true);
 assert.equal(first.signal.aborted,true);
 const second=f.start();
 assert.equal(first.current(),false);
 assert.equal(first.finish(),false);
 assert.equal(second.current(),true);
 assert.equal(f.switchIdentity('fixture-two'),true);
 assert.equal(second.current(),false);
 assert.equal(second.signal.aborted,true);
});
test('repeat notifications for the same identity do not erase current work',()=>{
 const f=createConversationFence();
 assert.equal(f.switchIdentity(null),false);
 assert.equal(f.switchIdentity('fixture-one'),true);
 const request=f.start();
 assert.equal(f.switchIdentity('fixture-one'),false);
 assert.equal(f.start(),null);
 assert.equal(request.finish(),true);
 assert.ok(f.start());
});
test('sign-out invalidates the old session without interfering with the next guest prompt',()=>{
 const f=createConversationFence();
 f.switchIdentity('fixture-one');
 const before=f.start();
 assert.equal(f.switchIdentity(null),true);
 const after=f.start();
 assert.equal(before.finish(),false);
 assert.equal(after.signal.aborted,false);
 assert.equal(after.finish(),true);
});
