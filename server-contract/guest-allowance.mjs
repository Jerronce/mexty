import { createHmac } from 'node:crypto';

const LIMIT = 3;

function checkedToken(token,label) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{22,128}$/.test(token)) throw new TypeError('Invalid '+label);
  return token;
}

/**
 * Server-side admission for Mexty guest prompts, not called by the browser.
 * Caller must supply a guest session identity recovered from a verified, signed server cookie,
 * and an adapter supplying atomic per-key transactions. Session issuance/rate limits belong
 * at the gateway. This module never grants access to private memory or creates accounts.
 */
export function createMextyGuestAdmission({transaction, hashingKey}) {
  if (typeof transaction!=='function' || !Buffer.isBuffer(hashingKey) || hashingKey.length<32) {
    throw new TypeError('Missing atomic storage or a valid server key');
  }
  const hash = (...parts)=>createHmac('sha256',hashingKey).update(parts.join(':')).digest('hex');
  return ({verifiedGuestSession, requestId})=>{
    const subject=checkedToken(verifiedGuestSession,'verified guest session');
    const ticket=checkedToken(requestId,'request ID');
    const key='mexty_guest_v1_'+hash('mexty-guest','session-v1',subject);
    const requestKey=hash('mexty-guest','request-v1',subject,ticket);
    return transaction(key,(stored)=>{
      const previous=stored?.requests??[];
      if (!Array.isArray(previous) || previous.length>LIMIT || previous.some((v)=>typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v))) {
        throw new Error('Mexty guest quota record is invalid');
      }
      if (previous.includes(requestKey)) return {value:stored, result:{admitted:false,reason:'duplicate',remaining:LIMIT-previous.length}};
      if(previous.length===LIMIT) return {value:stored,result:{admitted:false,reason:'sign_in_required',remaining:0}};
      return {value:{requests:[...previous,requestKey]},result:{admitted:true,remaining:LIMIT-previous.length-1}};
    });
  };
}
