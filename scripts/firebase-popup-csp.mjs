// Google documents this origin for the Firebase popup/redirect loader.
// Change only script-src, retaining every other directive from the verified live release.
export function withFirebasePopupLoader(policy) {
  if (typeof policy !== 'string' || /[\r\n]/.test(policy)) throw new TypeError('Invalid content security policy');
  const parts=policy.split(';');
  const matches=parts.map((part,index)=>/^\s*script-src\s+\S/i.test(part)?index:-1).filter((index)=>index>=0);
  if (matches.length!==1 || parts.some((part)=>/^\s*script-src-elem(?:\s|$)/i.test(part))) {
    throw new Error('Review script policy manually before enabling Firebase sign-in');
  }
  const index=matches[0];
  if (parts[index].trim().split(/\s+/).includes("'none'")) throw new Error('Review deny-all script policy manually');
  if (!parts[index].trim().split(/\s+/).includes('https://apis.google.com')) parts[index]+=' https://apis.google.com';
  return parts.join(';');
}
