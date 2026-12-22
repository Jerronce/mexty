import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {openHeadsetWorkspace} from '../services/phone-headset/headset-workspace.js';
import { availableXR, requestImmersiveSession } from '../services/xrCapabilities.mjs';

const useSpatialLifecycle = typeof document === 'undefined' ? useEffect : useLayoutEffect;

export default function SpatialMexty({ onAsk, onSpeak, listening, latest, busy, canSpeak }) {
  const [supported, setSupported] = useState([]);
  const [status, setStatus] = useState('');
  const [active, setActive] = useState(false);
  const [joining, setJoining] = useState(false);
  const [draft, setDraft] = useState('');
  const panel = useRef(null);
  const mount = useRef(null);
  const session = useRef(null);
  const phoneView=useRef(null);
  const pending = useRef(null);
  const lifecycle = useRef(null);
  const live = useRef({ onAsk, onSpeak, canSpeak, latest, busy, listening });
  live.current = { onAsk, onSpeak, canSpeak, latest, busy, listening };

  useSpatialLifecycle(() => {
    const instance = {};
    lifecycle.current = instance;
    const mounted = () => lifecycle.current === instance;
    let revision = 0;
    const xr = navigator.xr;
    const overlay = panel.current;
    const stopSpatialSelection = (event) => event.preventDefault();
    overlay?.addEventListener('beforexrselect', stopSpatialSelection);
    async function refresh() {
      const requested = ++revision;
      const modes = await availableXR(xr, window.isSecureContext);
      if (mounted() && revision === requested) setSupported(modes);
    }
    refresh();
    xr?.addEventListener?.('devicechange', refresh);
    return () => {
      phoneView.current?.leave();phoneView.current=null;
      lifecycle.current = null;
      xr?.removeEventListener?.('devicechange', refresh);
      overlay?.removeEventListener('beforexrselect', stopSpatialSelection);
      const opened = session.current;
      session.current = null;
      pending.current = null;
      opened?.end().catch(() => {});
    };
  }, []);

  function end() { session.current?.end().catch(() => {}); }
  async function enter(mode) {
    if (pending.current || session.current) return;
    const instance = lifecycle.current;
    if (!instance) return;
    const attempt = {};
    pending.current = attempt;
    const current = () => lifecycle.current === instance && pending.current === attempt;
    setJoining(true);
    setStatus('');
    try {
      // Request the session in the original button gesture, before awaiting renderer setup.
      const opened = await requestImmersiveSession(navigator.xr, mode, panel.current);
      if (!current()) {
        await opened.end().catch(() => {});
        return;
      }
      session.current = opened;
      opened.addEventListener('end', () => {
        if (lifecycle.current !== instance || session.current !== opened) return;
        session.current = null;
        pending.current = null;
        setDraft('');
        setActive(false);
        setJoining(false);
      }, { once: true });
      const { openScene } = await import('../services/xrScene.mjs');
      if (!current() || session.current !== opened) return;
      await openScene({
        session: opened, mount: mount.current, mode,
        controls: () => ({
          ...live.current,
          onAsk: (text) => { if (current() && session.current === opened) live.current.onAsk(text); },
          onSpeak: () => { if (current() && session.current === opened) live.current.onSpeak(); },
        }), end: () => { if (current() && session.current === opened) end(); },
      });
      if (current() && session.current === opened) {
        setJoining(false);
        setActive(true);
      }
    } catch {
      if (!current()) return;
      const opened = session.current;
      session.current = null;
      pending.current = null;
      opened?.end().catch(() => {});
      setJoining(false);
      setStatus('Couldn’t open the immersive view. You can still ask Mexty on this page.');
    }
  }

  return <div className="mexty-spatial">
    <div ref={mount} className="mexty-spatial-mount" aria-hidden="true" />
    {!active && <div className="mexty-spatial-actions"><button type="button" disabled={joining} onClick={()=>{openHeadsetWorkspace({brand:'Mexty',mode:'phone',composer:'#mexty-prompt',guestRoot:'.primary-mexty-prompt',authRoot:'.mexty-identity',isSignedIn:()=>Boolean(document.querySelector('[data-mexty-account="signed-in"]')),openSignIn:()=>window.dispatchEvent(new Event('mexty-open-account')),reply:()=>live.current.latest,guestReply:()=>live.current.latest,send:text=>live.current.onAsk(text),speak:()=>live.current.onSpeak()}).then(view=>{phoneView.current=view;}).catch(()=>setStatus('The phone view could not open. You can still use this page.'));}}>Phone headset</button><p>For a phone viewer such as Shinecon. Use your remote, touch controls or optional voice. Phone movement depends on the browser.</p></div>}
    {!!supported.length && !active && <div className="mexty-spatial-actions" aria-label="Immersive views">
      {supported.includes('immersive-vr') && <button type="button" disabled={joining} onClick={() => enter('immersive-vr')}>Enter VR</button>}
      {supported.includes('immersive-ar') && <button type="button" disabled={joining} onClick={() => enter('immersive-ar')}>Enter AR</button>}
      {joining && <p role="status">Opening immersive view…</p>}
    </div>}
    <div ref={panel} className="mexty-ar-overlay" data-private data-xr-active={active || undefined} aria-hidden={!active}>
      {active && <div className="mexty-ar-controls">
        <form onSubmit={(e) => { e.preventDefault(); if (draft.trim() && !busy) { onAsk(draft); setDraft(''); } }}>
          <input aria-label="Ask Mexty in AR" placeholder="Ask Mexty…" maxLength={1200} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button type="submit" disabled={busy || !draft.trim()}>Ask</button>
        </form>
        {canSpeak && <button type="button" onClick={onSpeak}>{listening ? 'Stop microphone' : 'Speak a prompt'}</button>}
        <button type="button" onClick={end}>Exit immersive view</button>
        <p role="status">{busy ? 'Mexty is thinking…' : latest}</p>
      </div>}
    </div>
    {status && <p role="status">{status}</p>}
  </div>;
}
