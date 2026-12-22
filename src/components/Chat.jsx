import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Camera, ExternalLink, Heart, Mic, MicOff, Music, Send, Sparkles, UserRound, Video } from 'lucide-react';
import SpatialMexty from './SpatialMexty';
import MextyIdentity from './MextyIdentity';
import { createConversationFence } from '../services/conversationFence.mjs';
import { generateResponse } from '../services/gemini';
import { buildMailtoLink, sendMessageToJerry } from '../services/contact';
import { jerryProfile } from '../data/jerryProfile';
import jerryPhoto from '../assets/jerry.jpg';

const modes = [
  { id: 'chat', label: 'Chat', icon: Bot },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'video', label: 'Video', icon: Video }
];

const starterPrompts = [
  'Who is Jerry?',
  'What live apps has Jerry built?',
  'Play Jerry music link',
  'Support Jerry in USD',
  'Show me the portfolio'
];

const mouthShapes = ['rest', 'wide', 'open', 'round', 'smile'];

function stripMarkdown(text) {
  return String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickMouthShape(word = '') {
  const clean = word.toLowerCase();
  if (/[oquw]/.test(clean)) return 'round';
  if (/[bmpfv]/.test(clean)) return 'smile';
  if (/[aeh]/.test(clean)) return 'wide';
  if (/[iy]/.test(clean)) return 'open';
  return mouthShapes[Math.floor(Math.random() * (mouthShapes.length - 1)) + 1];
}

const GREETING = Object.freeze({
  role: 'assistant',
  content: 'I’m Mexty. Ask about Jerry’s public work or Prae Autonomous Systems. Don’t include passwords, payment details, or private records.',
});

const Chat = () => {
  const [mode, setMode] = useState('chat');
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [avatarState, setAvatarState] = useState('idle');
  const [mouthShape, setMouthShape] = useState('rest');
  const [spokenPreview, setSpokenPreview] = useState('');
  const [speechFallback, setSpeechFallback] = useState('');
  const [messages, setMessages] = useState([GREETING]);
  const [contact, setContact] = useState({ name: '', email: '', message: '', priority: 'normal' });
  const [contactStatus, setContactStatus] = useState('');
  const [spatialEpoch, setSpatialEpoch] = useState(0);
  const recognitionRef = useRef(null);
  const transcriptRef = useRef(null);
  const fenceRef = useRef(null);
  const fence = fenceRef.current ?? (fenceRef.current = createConversationFence());
  const fallbackTimerRef = useRef(null);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript && messages.length > 1) transcript.scrollTop = transcript.scrollHeight;
  }, [messages, isThinking]);

  useEffect(() => {
    return () => {
      fence.reset();
      recognitionRef.current?.abort();
      window.speechSynthesis?.cancel();
      window.clearInterval(fallbackTimerRef.current);
    };
  }, [fence]);

  const quickContext = useMemo(
    () => [
      { label: 'Name', value: jerryProfile.name },
      { label: 'Nickname', value: jerryProfile.nickname },
      { label: 'Role', value: 'Founder, AI Engineer, Full-stack Developer' },
      { label: 'Portfolio', value: 'Jerronce.github.io' }
    ],
    []
  );

  const askMexty = async (text = input) => {
    const clean = text.trim().slice(0, 1200);
    if (!clean) return;
    const request = fence.start();
    if (!request) return;

    const nextMessages = [...messages, { role: 'user', content: clean }];
    setMessages(nextMessages);
    setInput('');
    setIsThinking(true);

    try {
      const response = await generateResponse(nextMessages, request.signal);
      if (!request.current()) return;
      setMessages((current) => [...current, { role: 'assistant', content: response }]);
      if (mode === 'voice' || mode === 'video') speak(response);
    } catch(error) {
      if (request.current()) { setInput(clean);setMessages((current) => [...current, { role: 'assistant', content: error.message||'Mexty couldn’t respond. Please try again.' }]);if(error.code==='SIGN_IN_REQUIRED')window.dispatchEvent(new Event('mexty-open-account')); }
    } finally {
      if (request.finish()) setIsThinking(false);
    }
  };

  const handleAccountChange = (uid) => {
    if (!fence.switchIdentity(uid)) return;
    setSpatialEpoch((epoch) => epoch + 1);
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    window.speechSynthesis?.cancel();
    window.clearInterval(fallbackTimerRef.current);
    setMessages([GREETING]);
    setInput('');
    setIsThinking(false);
    setIsListening(false);
    setIsSpeaking(false);
    setSpokenPreview('');
    setMouthShape('rest');
    setAvatarState('idle');
    setSpeechFallback('');
    setContact({ name: '', email: '', message: '', priority: 'normal' });
    setContactStatus('');
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setSpeechFallback('');
    if (nextMode === 'video') {
      const generation = fence.generation();
      window.setTimeout(() => {
        if (generation !== fence.generation()) return;
        speak("Mexty live room is on. I am Jerry's conversational digital twin. Ask me anything, and I will answer with Jerry energy.");
      }, 120);
    }
  };

  const speak = (text) => {
    const cleanText = stripMarkdown(text);
    if (!cleanText) return;
    if (!('speechSynthesis' in window)) {
      setSpeechFallback('Text-to-speech is not available in this browser. Mexty can still reply in text.');
      setAvatarState('idle');
      setMouthShape('rest');
      return;
    }

    window.speechSynthesis.cancel();
    window.clearInterval(fallbackTimerRef.current);

    const generation = fence.generation();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 0.96;
    utterance.pitch = 0.94;
    utterance.volume = 1;
    let boundaryReceived = false;
    const words = cleanText.split(/\s+/).filter(Boolean);
    let fallbackIndex = 0;

    utterance.onstart = () => {
      if (generation !== fence.generation()) return;
      setIsSpeaking(true);
      setAvatarState('speaking');
      setSpeechFallback('');
      setSpokenPreview(cleanText.slice(0, 160));
      fallbackTimerRef.current = window.setInterval(() => {
        if (generation !== fence.generation() || boundaryReceived) return;
        const word = words[fallbackIndex % Math.max(words.length, 1)] || '';
        setMouthShape(pickMouthShape(word));
        fallbackIndex += 1;
      }, 140);
    };
    utterance.onboundary = (event) => {
      if (generation !== fence.generation()) return;
      boundaryReceived = true;
      const fragment = cleanText.slice(event.charIndex).split(/\s+/)[0] || '';
      setMouthShape(pickMouthShape(fragment));
    };
    utterance.onend = () => {
      if (generation !== fence.generation()) return;
      window.clearInterval(fallbackTimerRef.current);
      setIsSpeaking(false);
      setAvatarState('idle');
      setMouthShape('rest');
    };
    utterance.onerror = () => {
      if (generation !== fence.generation()) return;
      window.clearInterval(fallbackTimerRef.current);
      setIsSpeaking(false);
      setAvatarState('idle');
      setMouthShape('rest');
      setSpeechFallback('Speech playback was interrupted. The answer is still available in the chat transcript.');
    };
    window.speechSynthesis.speak(utterance);
  };

  const toggleListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechFallback('Voice input is unavailable in this browser. You can still type a prompt.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setAvatarState('idle');
      return;
    }

    const recognition = new SpeechRecognition();
    const generation = fence.generation();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      if (generation !== fence.generation()) return;
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      askMexty(transcript);
    };
    recognition.onend = () => {
      if (generation !== fence.generation()) return;
      setIsListening(false);
      setAvatarState((current) => (current === 'listening' ? 'idle' : current));
    };
    recognition.onerror = () => {
      if (generation !== fence.generation()) return;
      setIsListening(false);
      setAvatarState('idle');
    };
    recognitionRef.current = recognition;
    setIsListening(true);
    setAvatarState('listening');
    try { recognition.start(); } catch { setIsListening(false); setAvatarState('idle'); setSpeechFallback('Could not start the microphone. You can still type a prompt.'); }
  };

  const handleContactSubmit = async (event) => {
    event.preventDefault();
    if (!contact.message.trim()) return;

    const generation = fence.generation();
    setContactStatus('Sending message to Jerry...');
    try {
      await sendMessageToJerry(contact);
      if (generation !== fence.generation()) return;
      setContactStatus('Sent. Jerry will get the alert by email.');
      setContact({ name: '', email: '', message: '', priority: 'normal' });
    } catch (error) {
      if (generation !== fence.generation()) return;
      buildMailtoLink(contact);
      setContactStatus(`Direct delivery is waiting for Firebase Functions. For privacy, use Jerry's official social links or try again after backend email is enabled. (${error.message})`);
    }
  };

  return (
    <section className="twin-shell" id="ask-mexty" aria-label="Ask Mexty">
      <header className="twin-header">
        <div className="avatar-orb">
          <img src={jerryPhoto} alt="Mexty avatar based on Jerry Adedurin" />
          <span className={isSpeaking ? 'voice-ring active' : 'voice-ring'} />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#f6c453]">Live Twin</p>
          <h3 className="text-2xl font-black text-white">Mexty</h3>
          <p className="text-sm text-white/68">Ask about Jerry and his public work</p>
        </div>
      </header>

      <form className="chat-form primary-mexty-prompt" data-prae-guest-form onSubmit={(event) => { event.preventDefault(); askMexty(); }}>
        <button className={isListening ? 'mic-button active' : 'mic-button'} type="button" onClick={toggleListening} aria-label={isListening ? 'Stop microphone' : 'Speak a prompt'}>
          {isListening ? <MicOff size={18} /> : <Mic size={18} />}
        </button>
        <input id="mexty-prompt" aria-label="Ask Mexty" value={input} onChange={(event) => setInput(event.target.value)} maxLength={1200} placeholder="Ask Mexty about Jerry or Prae Autonomous Systems…" />
        <button className="send-button" type="submit" disabled={!input.trim() || isThinking} aria-label="Send message"><Send size={18} /></button>
      </form>
      {speechFallback && mode === 'chat' && <p role="status">{speechFallback}</p>}
      <p className="mexty-trial-note">Try three messages. Sign in or create a free account to keep chatting.</p>
      <MextyIdentity onAccountChange={handleAccountChange} />
      <SpatialMexty key={spatialEpoch} onAsk={askMexty} onSpeak={toggleListening} listening={isListening} latest={messages.at(-1)?.role === 'assistant' ? messages.at(-1).content : ''} busy={isThinking} canSpeak={Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)} />
      <div className="mode-tabs" role="tablist" aria-label="Conversation mode">
        {modes.map(({ id, label, icon: Icon }) => (
          <button key={id} className={mode === id ? 'mode-tab active' : 'mode-tab'} onClick={() => handleModeChange(id)} type="button">
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {mode === 'video' && (
        <div className={`video-stage avatar-state-${avatarState}`}>
          <div className={`video-avatar ${isSpeaking ? 'speaking' : ''} ${isListening ? 'listening' : ''}`}>
            <div className="avatar-portrait">
              <img src={jerryPhoto} alt="Mexty talking avatar based on Jerry Adedurin" />
              <div className="talking-aura" />
              <div className={`avatar-mouth mouth-${mouthShape}`} aria-hidden="true">
                <span />
              </div>
              <div className="avatar-eye left" aria-hidden="true" />
              <div className="avatar-eye right" aria-hidden="true" />
            </div>
            <div className="voice-visualizer" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, index) => <span key={index} />)}
            </div>
            <div className="video-status">
              <Camera size={16} />
              <span>
                {isListening ? 'Listening...' : isSpeaking ? 'Mexty is speaking' : 'Video room ready'}
              </span>
            </div>
            {speechFallback && <p className="avatar-fallback">{speechFallback}</p>}
          </div>
          <div className="video-copy">
            <Sparkles size={18} />
            <span><strong>Mexty Live Room</strong> uses private, browser-local speech and lip animation. Ask anything and Mexty will speak the reply when your browser supports text-to-speech.</span>
            {spokenPreview && <p className="spoken-preview">{spokenPreview}</p>}
          </div>
        </div>
      )}

      <div className="action-links">
        <a href={jerryProfile.supportUrl} target="_blank" rel="noreferrer">
          <Heart size={16} />
          <span>Support Jerry</span>
        </a>
        <a href={jerryProfile.portfolioUrl} target="_blank" rel="noreferrer">
          <ExternalLink size={16} />
          <span>Portfolio</span>
        </a>
        <a href={jerryProfile.links.music} target="_blank" rel="noreferrer">
          <Music size={16} />
          <span>All Music Platforms</span>
        </a>
        <a href={jerryProfile.links.spotify} target="_blank" rel="noreferrer">
          <Music size={16} />
          <span>Spotify</span>
        </a>
      </div>

      <div className="quick-facts">
        {quickContext.map((item) => (
          <div key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>

      <div className="prompt-row">
        {starterPrompts.map((prompt) => (
          <button key={prompt} type="button" onClick={() => askMexty(prompt)}>
            {prompt}
          </button>
        ))}
      </div>

      <div className="messages-pane" ref={transcriptRef} aria-live="polite" data-private>
        {messages.map((message, index) => (
          <article key={`${message.role}-${index}`} className={message.role === 'user' ? 'message user' : 'message assistant'}>
            <div className="message-icon">{message.role === 'user' ? <UserRound size={16} /> : <Bot size={16} />}</div>
            <div className="message-body">{renderMarkdown(message.content)}</div>
          </article>
        ))}
        {isThinking && (
          <article className="message assistant">
            <div className="message-icon"><Bot size={16} /></div>
            <div className="message-body"><p>Mexty is thinking...</p></div>
          </article>
        )}
      </div>

      <p>For product help, email <a href="mailto:support@praetechnologies.online">support@praetechnologies.online</a>.</p>
      <form className="contact-panel" onSubmit={handleContactSubmit}>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={contact.name} onChange={(event) => setContact({ ...contact, name: event.target.value })} placeholder="Your name" />
          <input value={contact.email} onChange={(event) => setContact({ ...contact, email: event.target.value })} placeholder="Your email" type="email" />
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <textarea value={contact.message} onChange={(event) => setContact({ ...contact, message: event.target.value })} placeholder="Message for real Jerry" rows="2" />
          <button type="submit">Alert Jerry</button>
        </div>
        {contactStatus && <p>{contactStatus}</p>}
      </form>
    </section>
  );
};

function renderMarkdown(text) {
  return text.split('\n').map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return <br key={index} />;

    const content = renderBold(trimmed.replace(/^[-*]\s+/, ''));
    if (/^[-*]\s+/.test(trimmed)) {
      return <p className="md-bullet" key={index}>{content}</p>;
    }

    return <p key={index}>{content}</p>;
  });
}

function renderBold(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }

    return part;
  });
}

export default Chat;
