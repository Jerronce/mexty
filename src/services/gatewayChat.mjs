export async function sendGatewayPrompt(prompt,{memberToken,guestEndpoint,memberEndpoint,transport=fetch,signal}={}){
 const endpoint=memberToken?memberEndpoint:guestEndpoint;
 if(typeof endpoint!=='string'||!endpoint.startsWith('/api/mexty/')||endpoint.startsWith('//')||/[?#\\]/.test(endpoint))throw Error('Mexty chat is being connected. Your existing public links still work.');
 const response=await transport(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(memberToken?{Authorization:'Bearer '+memberToken}:{})},credentials:memberToken?'omit':'same-origin',redirect:'error',cache:'no-store',signal,body:JSON.stringify({prompt:String(prompt).trim().slice(0,1200),requestId:crypto.randomUUID().replaceAll('-','')})});
 const result=await response.json().catch(()=>null);
 if((response.status===429&&result?.error==='sign_in_required')||response.status===401)throw Object.assign(Error('Please sign in or create an account to keep chatting.'),{code:'sign_in_required'});
 if(!response.ok||typeof result?.reply!=='string'||!result.reply.trim()||result.reply.length>8000)throw Error('Mexty could not reply just now. Please try again.');
 return result.reply;
}
