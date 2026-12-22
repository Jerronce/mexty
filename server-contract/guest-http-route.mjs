import {createMextyGuestAdmission} from './guest-allowance.mjs';

const MAX_BYTES=8192;
const TOKEN=/^[A-Za-z0-9_-]{22,128}$/;
const response=(status,data)=>Response.json(data,{status,headers:{
  'cache-control':'no-store','x-content-type-options':'nosniff',
}});

async function parseBody(request) {
  const stream=request.body?.getReader();
  if(!stream) throw new Error('missing body');
  try {
    let length=0;
    const decoder=new TextDecoder('utf-8',{fatal:true});
    let body='';
    for(;;){
      const {done,value}=await stream.read();
      if(done) break;
      length+=value.byteLength;
      if(length>MAX_BYTES) throw new RangeError('body exceeds limit');
      body+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(body+decoder.decode());
  }catch(error){void stream.cancel().catch(()=>{});throw error;}
  finally{stream.releaseLock();}
}

/**
 * The host attaches only a signed guest-cookie verifier, an atomic per-key
 * storage adapter, and a dedicated public model capability with no private
 * source, connectors or tools. This route does not issue guest sessions.
 */
export function createMextyGuestRoute({origin, verifySignedGuestCookie, transaction, hashingKey, runPublicPrompt}={}) {
  if(typeof origin!=='string'||origin!==new URL(origin).origin||!origin.startsWith('https://')||
     typeof verifySignedGuestCookie!=='function'||typeof runPublicPrompt!=='function') {
    throw new TypeError('Guest isolation dependencies are required');
  }
  const admit=createMextyGuestAdmission({transaction,hashingKey});
  return async function handleGuest(request) {
    const url=new URL(request.url);
    if(url.origin!==origin||url.pathname!=='/api/mexty/guest'||url.search) return response(404,{error:'not_found'});
    if(request.method!=='POST') return response(405,{error:'method_not_allowed'});
    if(request.headers.get('origin')!==origin||request.headers.has('authorization')) return response(403,{error:'guest_only'});
    if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type')??'')) {
      return response(415,{error:'json_required'});
    }
    const cookies=(request.headers.get('cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-mexty_guest='));
    const cookie=cookies.length===1?cookies[0].slice('__Host-mexty_guest='.length):'';
    if(!/^[A-Za-z0-9._-]{22,2048}$/.test(cookie)) return response(401,{error:'guest_session_required'});
    let body;
    try {body=await parseBody(request);}
    catch(error){return response(error instanceof RangeError?413:400,{error:'invalid_prompt'});}
    const {prompt,requestId}=body??{};
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==2||
       typeof prompt!=='string'||!prompt.trim()||prompt.length>1200||typeof requestId!=='string'||!TOKEN.test(requestId)) {
      return response(400,{error:'invalid_prompt'});
    }
    try {
      const session=await verifySignedGuestCookie(cookie);
      if(typeof session!=='string'||!TOKEN.test(session)) return response(401,{error:'guest_session_required'});
      const result=await admit({verifiedGuestSession:session,requestId});
      if(result?.reason==='duplicate'&&result.admitted===false) return response(409,{error:'duplicate_request'});
      if(result?.reason==='sign_in_required'&&result.admitted===false&&result.remaining===0) return response(429,{error:'sign_in_required',remaining:0});
      if(result?.admitted!==true||!Number.isInteger(result.remaining)||result.remaining<0||result.remaining>2) throw new Error('Unverified admission');
      // One attempt per admitted ticket. Failure does not refund quota, to prevent
      // ambiguous upstream failure and duplicate prompts. Neither IDs nor cookies
      // are forwarded to the public model capability.
      const reply=await runPublicPrompt(prompt.trim());
      if(typeof reply!=='string'||!reply.trim()||reply.length>8000) throw new Error('Invalid public reply');
      return response(200,{reply,remaining:result.remaining});
    }catch{return response(503,{error:'temporarily_unavailable'});}
  };
}
