import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { createXRPrompt, keyboardButtons, buttonAtUV, MAX_DRAFT } from '../src/services/xrPromptKeyboard.mjs';
import { openScene } from '../src/services/xrScene.mjs';

test('controller layout maps actual button centers, leaves gaps and never sends mere typing', () => {
  const draft=createXRPrompt();
  for(const button of keyboardButtons(draft.read())) {
    assert.equal(buttonAtUV([button],{x:(button.x+button.width/2)/1024,y:1-(button.y+button.height/2)/640}),button.id);
  }
  assert.equal(buttonAtUV(keyboardButtons(draft.read()), {x:0.333,y:0.1}),undefined);
  assert.equal(draft.apply('key:a'),undefined);
  draft.apply('type'); draft.apply('shift'); draft.apply('key:h'); draft.apply('key:i');
  draft.apply('space'); draft.apply('key:1'); draft.apply('backspace');
  assert.equal(draft.read().draft,'Hi ');
  assert.equal(draft.apply('submit',{busy:true}),undefined);
  assert.equal(draft.read().draft,'Hi ');
  assert.deepEqual(draft.apply('submit'),{type:'submit',text:'Hi'});
  assert.equal(draft.read().draft,'');
});
test('draft stays bounded, empty/blank never submits, cancel and exit erase it',()=>{
  const a=createXRPrompt();
  a.apply('type'); a.apply('space');
  assert.equal(a.apply('submit'),undefined);
  for(let i=0;i<MAX_DRAFT+20;i++) a.apply('key:x');
  assert.equal(a.read().draft.length,MAX_DRAFT);
  a.apply('cancel');
  assert.deepEqual(a.read(),{typing:false,shift:false,draft:''});
  a.apply('type'); a.apply('key:v');
  assert.deepEqual(a.apply('exit'),{type:'exit'});
  assert.equal(a.read().draft,'');
  assert.equal(createXRPrompt().read().draft,'');
});

test('openScene: physical-ray geometry drives real text path without voice; exit/reopen stops stale actions',async()=>{
  const previous = globalThis.document;
  const seen=[];
  const ctx={fillRect(){},clearRect(){},fillText(text){seen.push(text);},measureText(text){return {width:[...text].length*15};}};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const asked=[];
  let voiceCalls=0, exitCalls=0, busy=false, canSpeak=false;
  const modes=[];
  async function mount(mode){
    modes.push(mode);
    const session=new EventTarget();
    const controllers=[new Group(),new Group()];
    let draw;
    const renderer={
      xr:{setReferenceSpaceType(){},getController(index){return controllers[index];},async setSession(){}},
      domElement:{remove(){}},
      setAnimationLoop(fn){draw=fn;}, dispose(){}, render(){},
    };
    await openScene({session,mode,controls:()=>({onAsk:value=>asked.push(value), onSpeak:()=>voiceCalls++,busy,canSpeak,latest:''}),
      end:()=>{exitCalls++;session.dispatchEvent(new Event('end'));}, createRenderer:()=>renderer});
    draw(0,null);
    return {active:()=>typeof draw==='function', trigger(x,y){
      controllers[0].position.set((x/1024-0.5)*1.6,0.44-y/640,0);
      controllers[0].dispatchEvent({type:'select'});
      draw?.(0,null);
    }};
  }
  try {
    const vr=await mount('immersive-vr');
    assert.ok(seen.includes('Type a prompt'));
    assert.ok(seen.includes('Voice unavailable'));
    vr.trigger(500,572);
    assert.equal(voiceCalls,0);
    vr.trigger(170,572);
    vr.trigger(548,365); // y key, second row, sixth column
    vr.trigger(98,425); // a key, third row
    assert.deepEqual(asked,[]);
    busy=true;
    vr.trigger(680,572); // Send
    assert.deepEqual(asked,[]);
    busy=false;
    vr.trigger(680,572);
    assert.deepEqual(asked,['ya']);
    vr.trigger(170,572);
    vr.trigger(98,425);
    vr.trigger(900,572);
    assert.equal(vr.active(),false);
    vr.trigger(680,572);
    assert.deepEqual(asked,['ya']);
    assert.equal(exitCalls,1);
    canSpeak=true;
    const ar=await mount('immersive-ar');
    ar.trigger(170,572); ar.trigger(680,572);
    assert.deepEqual(asked,['ya']);
    ar.trigger(550,572); // cancel
    ar.trigger(490,572); // regular microphone
    assert.equal(voiceCalls,1);
    assert.deepEqual(modes,['immersive-vr','immersive-ar']);
  } finally {
    if(previous===undefined) delete globalThis.document; else globalThis.document=previous;
  }
});
