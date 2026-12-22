import {createIntroClient} from './intro.mjs';
const intro=createIntroClient('mexty');
import {ownAccountToken} from './mextyIdentity.mjs';
export async function generateResponse(messages,sessionSignal){const prompt=messages.at(-1)?.content;if(typeof prompt!=='string'||!prompt.trim())throw Error('Write a message first.');const token=await ownAccountToken();const timeout=AbortSignal.timeout(25000),signal=sessionSignal&&AbortSignal.any?AbortSignal.any([sessionSignal,timeout]):sessionSignal||timeout;const result=await intro.ask(prompt,{memberToken:token,history:messages.slice(0,-1).slice(-4),signal});return result.reply;}
export default {generateResponse};
