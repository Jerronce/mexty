// The XR session owns this draft; it is never persisted.
export const PANEL_WIDTH = 1024;
export const PANEL_HEIGHT = 640;
export const MAX_DRAFT = 1200;
const keyboardRows = ['1234567890','qwertyuiop','asdfghjkl','zxcvbnm,.?'];
const rowButtons = keyboardRows.flatMap((row, line) => [...row].map((letter, index) => ({
  id:'key:'+letter, label:letter, x:52 + (10-row.length)*44 + index*90, y:280 + 62*line,
  width:80, height:54,
})));
const action = (id,label,x,width,y=544) => ({id,label,x,y,width,height:65});
const normal = [action('type','Type a prompt',52,280),action('voice','Speak',352,320),action('exit','Exit',692,280)];
const keyboard = [...rowButtons,action('shift','Shift',52,115),action('space','Space',177,155),
  action('backspace','Delete',342,130),action('cancel','Cancel',482,140),action('submit','Send',632,155),action('exit','Exit',797,175)];

export function keyboardButtons({typing,shift}, {canSpeak=false,listening=false}={}) {
  return (typing ? keyboard : normal).map(button => {
    if (button.id==='voice') return {...button,label:canSpeak?(listening?'Stop microphone':'Speak a prompt'):'Voice unavailable'};
    if (typing && shift && button.id.startsWith('key:')) return {...button,label:button.label.toUpperCase()};
    if (typing && shift && button.id==='shift') return {...button,label:'Shift on'};
    return button;
  });
}
export function buttonAtUV(buttons, uv) {
  if (!Number.isFinite(uv?.x) || !Number.isFinite(uv?.y)) return undefined;
  const x=uv.x*PANEL_WIDTH, y=(1-uv.y)*PANEL_HEIGHT;
  return buttons.find(button=>x>=button.x&&x<button.x+button.width&&y>=button.y&&y<button.y+button.height)?.id;
}
export function createXRPrompt() {
  let state = {typing:false,shift:false,draft:''};
  const clear = () => {state = {typing:false,shift:false,draft:''};};
  return {
    read: () => ({...state}),
    clear,
    apply(id,{busy=false}={}) {
      if (id==='exit') {clear(); return {type:'exit'};}
      if (!state.typing) {
        if (id==='type') state.typing=true;
        if (id==='voice') return {type:'voice'};
        return;
      }
      if (id==='cancel') {clear(); return;}
      if (id==='shift') {state.shift=!state.shift; return;}
      if (id==='backspace') {state.draft=state.draft.slice(0,-1); return;}
      if (id==='submit') {
        const text=state.draft.trim();
        if (busy || !text) return;
        clear(); return {type:'submit',text};
      }
      const letter = id==='space'?' ':id?.slice(4);
      if (id!=='space' && !(id?.startsWith('key:') && typeof letter==='string' && /^[a-z0-9,.?]$/.test(letter))) return;
      if (state.draft.length>=MAX_DRAFT) return;
      state.draft+=state.shift?letter.toUpperCase():letter;
      if (/[a-z]/.test(letter)) state.shift=false;
    },
  };
}
