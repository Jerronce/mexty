export const MEXTY_PROJECT_ID = 'mexty101';
const allowedHosts = new Set(['mexty.praetechnologies.online', 'mexty.web.app']);
const entries = Object.freeze([
  {id:'apple', label:'Apple', firebaseId:'apple.com'},
  {id:'google', label:'Google', firebaseId:'google.com'},
  {id:'github', label:'GitHub', firebaseId:'github.com'},
  {id:'facebook', label:'Facebook', firebaseId:'facebook.com'},
  {id:'x', label:'X', firebaseId:'twitter.com'},
  {id:'microsoft', label:'Microsoft', firebaseId:'microsoft.com'},
  {id:'yahoo', label:'Yahoo', firebaseId:'yahoo.com'},
  {id:'linkedin', label:'LinkedIn', firebaseId:'oidc.linkedin'},
]);
export function enabledMextyProviders(value) {
  const flags = new Set(typeof value === 'string' ? value.split(',').map((key)=>key.trim().toLowerCase()) : []);
  return entries.filter((entry)=>flags.has(entry.id));
}
export function ownMextyConfig(config, url, secure) {
  if (!secure || typeof url !== 'string') throw new Error('Mexty sign-in requires HTTPS');
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.port || !allowedHosts.has(parsed.hostname) ||
      config?.projectId !== MEXTY_PROJECT_ID) {
    throw new Error('Mexty sign-in is not configured for this site');
  }
  for (const k of ['apiKey','appId']) {
    if (typeof config[k] !== 'string' || !config[k].trim()) throw new Error('Mexty configuration is incomplete');
  }
  return { projectId:MEXTY_PROJECT_ID, appId:config.appId, apiKey:config.apiKey, authDomain:parsed.hostname };
}
export function mextyAuthMessage(code) {
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'Sign-in was cancelled.';
  if (code === 'auth/popup-blocked') return 'This browser blocked the sign-in window. Continue in this browser instead.';
  if (code === 'auth/account-exists-with-different-credential') return 'Use the sign-in method already connected to your Mexty account.';
  return 'Mexty could not sign you in. Please try again or contact support.';
}
