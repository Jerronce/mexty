import { buildJerrySystemPrompt, jerryProfile, privateContactRedirect, supportPitch, whoIsJerryAnswer } from '../data/jerryProfile';

const SYSTEM_PROMPT = buildJerrySystemPrompt();
const UNIFIED_AI_ENDPOINT =
  import.meta.env.VITE_UNIFIED_AI_ENDPOINT ||
  'https://vercel-ai-proxy-omega.vercel.app/api/ai/process';
const fallbackIntents = [
  {test: /(?:customer|product|technical|account|billing)\s+(?:help|support)|support\s+(?:email|address|contact)|(?:email|contact).*support|contact (?:prae|support)|corporate (?:email|contact)/i, response: 'For product and account help, email support@praetechnologies.online. Mexty correspondence: mexty@praetechnologies.online. Company: https://praetechnologies.online.'},
  {
    test: /(who is|who's|about jerry|about jeremiah|tell me about|what does jerry do|what does he do)/i,
    response: `**Who is Jerry?**\n\n${whoIsJerryAnswer}\n\nHe is not just one lane. He builds software, designs product experiences, makes music, and keeps pushing like someone who knows exactly what a second chance is worth.`
  },
  {
    test: /(stroke|surviv|2011|health|died|woke)/i,
    response:
      '**Mexty here.** Jerry is a stroke survivor who used coding and music to fight his way back. That resilience is part of why he ships with urgency: every build, every song, every product is proof that physical hurdles do not get to define his execution speed.'
  },
  {
    test: /(project|prae|praehire|farad|radar|prachat|github|portfolio|live app|website|web app)/i,
    response: `Jerry has shipped several **live apps and product systems**:\n\n- **PraeHire AI:** ${jerryProfile.links.praehire}\n- **Farad:** ${jerryProfile.links.farad}\n- **Portfolio:** ${jerryProfile.portfolioUrl}\n- **GitHub:** ${jerryProfile.links.github}\n\nHe also builds around Radar, Prachat, AI systems, UI/UX, and immersive worlds like Horizons of Light.`
  },
  {
    test: /(skill|work|hire|job|design|ai|ml|ux)/i,
    response: `Jerry's core stack is **${jerryProfile.skills.slice(0, 5).join(', ')}** and startup execution. He is strongest where AI engineering, product thinking, UI/UX, and live shipping meet.`
  },
  {
    test: /(support|donat|sponsor|invest|back|fund|flutterwave|studio|microphone)/i,
    response: `Absolutely. ${supportPitch}`
  },
  {
    test: /(music|spotify|artist|song|rap|rapper|sing|singer|producer|afrobeats|afropop)/i,
    response: `**Jerry is also Jerronce the musician.** He raps, sings, produces, and experiments across styles instead of staying boxed into one genre. Listen on every platform here: ${jerryProfile.links.music} or straight on Spotify: ${jerryProfile.links.spotify}`
  },
  {
    test: /(contact|phone|email|message|reach|call|whatsapp|address|house|location)/i,
    response: privateContactRedirect
  }
];

export const generateResponse = async (messages) => {
  try {
    const backendResponse = await generateBackendResponse(messages);
    if (backendResponse) return backendResponse;
    return generateLocalResponse(messages.at(-1)?.content || '');
  } catch (error) {
    console.error('Unified AI Error:', error);
    return generateLocalResponse(messages.at(-1)?.content || '');
  }
};

export const generateLocalResponse = (message) => {
  const hit = fallbackIntents.find((item) => item.test.test(message));
  if (hit) return hit.response;

  return `**Mexty here.** I am Jerry Adedurin's conversational digital twin, so ask me naturally.\n\nI can talk about who Jerry is, his UoPeople Computer Science journey, Prae Technologies, live apps like **Farad** and **PraeHire AI**, music as **Jerronce**, design, AI/ML, Roblox worlds, resilience, and the bigger mission. If a question touches private details or something Jerry should handle personally, I will point you to the contact form or official links.`;
};

async function generateBackendResponse(messages) {
  try {
    if (!UNIFIED_AI_ENDPOINT) return null;

    const lastMessage = messages.at(-1)?.content;
    if (!lastMessage) return null;

    const response = await fetch(UNIFIED_AI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        origin: 'mexty',
        task: 'digital-twin-chat',
        prompt: `${SYSTEM_PROMPT}\n\nVisitor: ${lastMessage}`,
        context: {
          surface: 'prachat-mexty-chat'
        },
        history: messages.slice(0, -1).map((message) => ({
          role: message.role === 'assistant' ? 'assistant' : 'user',
          content: message.content
        }))
      })
    });

    if (!response.ok) return null;
    const data = await response.json();
    return data.response || null;
  } catch (error) {
    console.warn('Backend AI unavailable:', error);
    return null;
  }
}

export default { generateResponse };
