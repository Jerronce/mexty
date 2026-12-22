import { getApps, initializeApp } from 'firebase/app';
import {
  browserPopupRedirectResolver, browserSessionPersistence, initializeAuth, getAuth, getRedirectResult,
  signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged, GoogleAuthProvider, GithubAuthProvider,
  FacebookAuthProvider, TwitterAuthProvider, OAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail,
} from 'firebase/auth';
import { enabledMextyProviders, ownMextyConfig } from './mextyAuthPolicy.mjs';
import verified from './verified-providers.json';
const name = 'mexty-web-identity';
let activeAuth;
export async function ownAccountToken(){const user=activeAuth?.currentUser;if(!user)return null;const uid=user.uid,token=await user.getIdToken();if(activeAuth.currentUser?.uid!==uid)throw Error('Your account changed.');return token;}


function providerFor(id) {
  switch (id) {
    case 'google.com': return new GoogleAuthProvider();
    case 'github.com': return new GithubAuthProvider();
    case 'facebook.com': return new FacebookAuthProvider();
    case 'twitter.com': return new TwitterAuthProvider();
    default: return new OAuthProvider(id);
  }
}

export async function prepareMextyIdentity(configured) {
  const providers = enabledMextyProviders(configured);
  if (!providers.length && !verified.emailPassword) throw new Error('Mexty sign-in is not enabled');
  // Public Firebase client config is served by this Hosting project. No provider secrets go to the browser.
  const response = await fetch('/__/firebase/init.json', { cache:'no-store', credentials:'omit', redirect:'error' });
  if (!response.ok) throw new Error('Mexty sign-in config is unavailable');
  const configs = ownMextyConfig(await response.json(), window.location.href, window.isSecureContext);
  const existing = getApps().find((app)=>app.name===name);
  const auth = existing ? getAuth(existing) : initializeAuth(initializeApp(configs,name), {
    persistence:browserSessionPersistence,
    popupRedirectResolver:browserPopupRedirectResolver,
  });
  activeAuth=auth;
  const registered = new Map(providers.map(({id,firebaseId})=>[id,providerFor(firebaseId)]));
  const select = (provider) => {
    const selected=registered.get(provider);
    if (!selected) throw new Error('This provider is not enabled for Mexty');
    return selected;
  };
  return {
    email: async(email,password,signup=false)=>{const result=await (signup?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,email,password);if(signup)await sendEmailVerification(result.user);return result;},
    reset: email=>sendPasswordResetEmail(auth,email),
    observe: (callback) => onAuthStateChanged(auth,(user)=>callback(user?.uid ?? null)),
    finishRedirect: () => getRedirectResult(auth),
    popup: (provider) => signInWithPopup(auth,select(provider)),
    redirect: (provider) => signInWithRedirect(auth,select(provider)),
    logout: () => signOut(auth),
  };
}
