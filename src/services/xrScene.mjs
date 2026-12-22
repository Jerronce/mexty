import {
  CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PerspectiveCamera,
  PlaneGeometry, Raycaster, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { PANEL_WIDTH, PANEL_HEIGHT, buttonAtUV, createXRPrompt, keyboardButtons } from './xrPromptKeyboard.mjs';

function linesOf(ctx, text, width, limit) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && ctx.measureText(line + ' ' + word).width > width) {
      lines.push(line);
      if (lines.length === limit) { lines[limit - 1] += '…'; return lines; }
      line = '';
    }
    line = line ? line + ' ' + word : word;
  }
  return line ? [...lines, line] : lines;
}

export async function openScene({ session, mount, mode, controls, end,
  createRenderer = (options) => new WebGLRenderer(options),
}) {
  const renderer = createRenderer({ alpha: true, antialias: true });
  const scene = new Scene();
  if (mode === 'immersive-vr') scene.background = new Color(0x08132a);
  const camera = new PerspectiveCamera(55, 1, 0.05, 50);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');

  const canvas = document.createElement('canvas');
  canvas.width = PANEL_WIDTH; canvas.height = PANEL_HEIGHT;
  const ctx = canvas.getContext('2d');
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  const plate = new Mesh(new PlaneGeometry(1.6, 1), new MeshBasicMaterial({ map: texture }));
  const group = new Group();
  plate.position.set(0, -0.06, -1.7); group.add(plate); scene.add(group);
  const origin = new Vector3();
  const direction = new Vector3();
  const ray = new Raycaster();
  let last = '';
  let disposed = false;
  let placed = false;
  const attached = [];
  const prompt = createXRPrompt();

  function target(controller, buttons) {
    controller.updateWorldMatrix(true, false);
    origin.setFromMatrixPosition(controller.matrixWorld);
    direction.set(0, 0, -1).transformDirection(controller.matrixWorld);
    ray.set(origin, direction);
    plate.updateWorldMatrix(true, false);
    return buttonAtUV(buttons, ray.intersectObject(plate, false)[0]?.uv);
  }

  function draw() {
    const env = controls();
    const { latest, busy, listening, canSpeak } = env;
    const state = prompt.read();
    const reply = busy ? 'Mexty is thinking…' : latest || 'Ask about Jerry or Prae Autonomous Systems.';
    const buttons = keyboardButtons(state, env);
    const highlights = attached.filter(entry => entry.connected).map(entry => target(entry.controller,buttons));
    const copy = JSON.stringify([reply, busy, listening, canSpeak, state, highlights]);
    if (last === copy) return;
    last = copy;
    ctx.fillStyle = '#101b35'; ctx.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
    ctx.fillStyle = '#f6c453'; ctx.font = 'bold 60px sans-serif'; ctx.fillText('Ask Mexty', 52, 98);
    ctx.fillStyle = '#ffffff';
    if (state.typing) {
      ctx.font = '26px sans-serif'; ctx.fillText('Point, select, then Send. No microphone needed.', 52, 147);
      ctx.fillStyle = '#253754'; ctx.fillRect(52, 171, 920, 69);
      ctx.fillStyle = '#ffffff'; ctx.font = '33px sans-serif';
      const view = state.draft || 'Your prompt…';
      let tail = view;
      while (tail.length > 1 && ctx.measureText(tail).width > 841) tail = tail.slice(1);
      ctx.fillText((tail !== view ? '…' : '') + tail, 75, 214, 875);
      ctx.font = '22px sans-serif';
      ctx.fillText(busy ? 'Waiting for Mexty' : state.draft.length + ' / 1200', 52, 269);
    } else {
      ctx.font = '35px sans-serif';
      linesOf(ctx, reply.slice(0, 1600).replace(/\*\*/g, ''), 900, 8).forEach((line, i) => ctx.fillText(line, 52, 171 + i * 45, 900));
    }
    for (const {id,label,x,y,width,height} of buttons) {
      const disabled = (id==='voice'&&!canSpeak) || (id==='submit'&&(busy||!state.draft.trim()));
      ctx.fillStyle = disabled ? '#33415a' : highlights.includes(id) ? '#cfe8ff' :
        id==='submit'||id==='type' ? '#f6c453' : '#365879';
      ctx.fillRect(x,y,width,height);
      const dark = !disabled && (highlights.includes(id) || id==='submit' || id==='type');
      ctx.fillStyle = dark ? '#101b35' : '#ffffff'; ctx.font = 'bold 27px sans-serif';
      const labelWidth = Math.min(ctx.measureText(label).width,width-16);
      ctx.fillText(label,x+(width-labelWidth)/2,y+height/2+9,width-16);
    }
    texture.needsUpdate = true;
  }
  for (let index = 0; index < 2; index += 1) {
    const controller = renderer.xr.getController(index);
    const entry = {controller, connected:false};
    const connected = () => {entry.connected = true;};
    const disconnected = () => {entry.connected = false;};
    const select = () => {
      if (disposed) return;
      const env = controls();
      const hit = target(controller,keyboardButtons(prompt.read(),env));
      const result = prompt.apply(hit,env);
      if (result?.type==='exit') end();
      else if (result?.type==='voice' && env.canSpeak) env.onSpeak();
      else if (result?.type==='submit') env.onAsk(result.text);
    };
    controller.addEventListener('select', select);
    scene.add(controller);
    controller.addEventListener('connected', connected);
    controller.addEventListener('disconnected', disconnected);
    Object.assign(entry,{select, connectedHandler:connected, disconnectedHandler:disconnected});
    attached.push(entry);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    prompt.clear();
    last = '';
    for (const {controller, select, connectedHandler, disconnectedHandler} of attached) {
      controller.removeEventListener('select',select);
      controller.removeEventListener('connected',connectedHandler);
      controller.removeEventListener('disconnected',disconnectedHandler);
    }
    ctx.clearRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
    texture.dispose(); plate.geometry.dispose(); plate.material.dispose();
    renderer.dispose(); renderer.domElement.remove();
  }
  session.addEventListener('end', dispose, { once: true });
  mount?.appendChild(renderer.domElement);
  try {
    await renderer.xr.setSession(session);
    if (disposed) return;
    renderer.setAnimationLoop((_time, frame) => {
      if (!placed && frame) {
        const space = renderer.xr.getReferenceSpace();
        const pose = space && frame.getViewerPose(space);
        if (!pose) return;
        const { position, orientation } = pose.transform;
        group.position.set(position.x, position.y, position.z);
        direction.set(0, 0, -1).applyQuaternion(orientation);
        group.rotation.y = Math.atan2(-direction.x, -direction.z);
        placed = true;
      }
      draw();
      renderer.render(scene, camera);
    });
  } catch (error) { dispose(); throw error; }
  return { dispose };
}
