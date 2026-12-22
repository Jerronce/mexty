import { useEffect, useRef, useState } from 'react';
import { enabledMextyProviders, mextyAuthMessage } from '../services/mextyAuthPolicy.mjs';
import verified from '../services/verified-providers.json';

const configured = import.meta.env.VITE_MEXTY_VERIFIED_PROVIDERS||verified.providers;
const providers = enabledMextyProviders(configured);
const emailEnabled=verified.emailPassword===true;
let loadIdentity;
function getIdentity() {
  loadIdentity ??= import('../services/mextyIdentity.mjs')
    .then((m)=>m.prepareMextyIdentity(configured))
    .catch((error)=>{loadIdentity=undefined; throw error;});
  return loadIdentity;
}

export default function MextyIdentity({ onAccountChange }) {
  const accountChange = useRef(onAccountChange);
  accountChange.current = onAccountChange;
  const identity = useRef(null);
  const accountPanel=useRef(null);
  useEffect(()=>{const open=()=>{if(accountPanel.current){accountPanel.current.open=true;accountPanel.current.scrollIntoView({block:'center'});}};window.addEventListener('mexty-open-account',open);return()=>window.removeEventListener('mexty-open-account',open);},[]);
  const [ready, setReady] = useState(false);
  const [signedIn,setSignedIn] = useState(false);
  const [active,setActive] = useState('');
  const [fallback,setFallback] = useState('');
  const [message,setMessage] = useState('');
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[signup,setSignup]=useState(false),[showPassword,setShowPassword]=useState(false);
  useEffect(()=>{
    if ((!providers.length&&!emailEnabled) || window.location.hostname !== 'mexty.praetechnologies.online') return;
    let live = true;
    let stop;
    getIdentity().then((runtime)=>{
      if (!live) return;
      identity.current = runtime;
      stop = runtime.observe((uid) => {
        setSignedIn(Boolean(uid));
        accountChange.current?.(uid);
      });
      setReady(true);
      runtime.finishRedirect().catch((e)=>{if(live) setMessage(mextyAuthMessage(e.code));});
    }).catch(()=>{
      if(live) setMessage('Mexty sign-in is temporarily unavailable.');
    });
    return ()=>{live=false; stop?.();};
  },[]);
  if (!providers.length&&!emailEnabled) return <p className="mexty-identity">Account sign-in is being prepared. You can still explore Jerry’s public work.</p>;
  // One canonical OAuth callback is registered per provider; legacy hosting remains a public website.
  if (typeof window !== 'undefined' && window.location?.hostname === 'mexty.web.app') {
    return <p className="mexty-identity"><a href="https://mexty.praetechnologies.online/#ask-mexty">Continue to Mexty to sign in</a></p>;
  }

  async function signIn(provider, redirect) {
    if (!identity.current || active) return;
    setMessage(''); setFallback(''); setActive(provider);
    try {
      if (redirect) await identity.current.redirect(provider);
      else await identity.current.popup(provider);
    } catch(e) {
      if (e.code === 'auth/popup-blocked' && !redirect) setFallback(provider);
      setMessage(mextyAuthMessage(e.code));
    } finally { setActive(''); }
  }

  return <details ref={accountPanel} className="mexty-identity" data-mexty-account={signedIn?"signed-in":"signed-out"} data-private>
    <summary>{signedIn ? 'Mexty account' : 'Sign in or create a Mexty account'}</summary>
    {signedIn
      ? <button type="button" onClick={()=>identity.current?.logout().catch(()=>setMessage('Could not sign out. Please try again.'))}>Sign out of Mexty</button>
      : ready && providers.map(({id,label})=><button type="button" key={id} disabled={Boolean(active)} onClick={()=>signIn(id,false)}>Continue with {label}</button>)}
    {!signedIn && fallback && <button type="button" onClick={()=>signIn(fallback,true)}>Continue in this browser</button>}

    {!signedIn&&emailEnabled&&<form onSubmit={async event=>{event.preventDefault();if(active||!identity.current)return;setActive('email');try{await identity.current.email(email,password,signup);setPassword('');setMessage(signup?'Your account is ready. Check your inbox for the verification email.':'You are signed in.');}catch{setMessage('That step could not finish. Check your details or use Forgot password.');}finally{setActive('');}}}>
      <label>Email<input type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)}/></label>
      <label>Password<input type={showPassword?'text':'password'} autoComplete={signup?'new-password':'current-password'} minLength={8} required value={password} onChange={event=>setPassword(event.target.value)}/></label>
      <button type="button" aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)}>{showPassword?'Hide password':'Show password'}</button>
      <button type="submit" disabled={Boolean(active)||!ready}>{signup?'Create account':'Sign in'}</button>
      <button type="button" onClick={()=>setSignup(!signup)}>{signup?'I already have an account':'Create an account'}</button>
      <button type="button" onClick={async()=>{if(!email)return setMessage('Enter your email first.');try{await identity.current?.reset(email);}catch{}setMessage('If that email has an account, check its inbox for a reset link.');}}>Forgot password?</button>
    </form>}

    {message && <p role="status">{message}</p>}
  </details>;
}
