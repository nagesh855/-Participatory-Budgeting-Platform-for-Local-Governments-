import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Bot, Check, Copy, Mic, MicOff, Minimize2, RotateCw, Send, Sparkles, Volume2, VolumeX } from 'lucide-react';
import axiosClient from '@/api/axiosClient.js';
import { useAuthStore } from '@/store/authStore.js';
import AIBadge from '@/components/AIBadge.jsx';
import { Button } from '@/components/ui/index.jsx';

const unwrap = (r) => r?.data?.data;
const assistantCopy = {
  en: { title: 'Civic Voice assistant', ask: 'Ask Civic Voice', open: 'Open Civic Voice assistant', close: 'Close Civic Voice assistant', clear: 'Clear chat history', minimize: 'Minimize assistant', welcome: 'How can I help you take part?', intro: 'Ask about proposals, voting, projects, or getting verified.', suggestions: ['How do I vote?', 'When does voting close?', 'Why is my verification pending?'], thinking: 'Thinking…', notice: 'AI answers can be wrong. Check important information with your local authority.', report: 'Report a bad answer', placeholder: 'Type your question…', send: 'Send message', voice: 'Start voice input', stopVoice: 'Stop voice input', enter: 'Enter to send · Shift+Enter for a new line' },
  hi: { title: 'Civic Voice सहायक', ask: 'Civic Voice से पूछें', open: 'Civic Voice सहायक खोलें', close: 'Civic Voice सहायक बंद करें', clear: 'चैट इतिहास मिटाएँ', minimize: 'सहायक छोटा करें', welcome: 'भाग लेने में मैं आपकी कैसे मदद कर सकता हूँ?', intro: 'प्रस्ताव, मतदान, परियोजनाओं या सत्यापन के बारे में पूछें।', suggestions: ['मैं मतदान कैसे करूँ?', 'मतदान कब बंद होगा?', 'मेरा सत्यापन लंबित क्यों है?'], thinking: 'सोच रहा है…', notice: 'AI के उत्तर गलत हो सकते हैं। महत्वपूर्ण जानकारी स्थानीय प्राधिकरण से जाँचें।', report: 'गलत उत्तर की सूचना दें', placeholder: 'अपना सवाल लिखें…', send: 'संदेश भेजें', voice: 'आवाज़ से लिखें', stopVoice: 'आवाज़ रोकें', enter: 'भेजने के लिए Enter · नई पंक्ति के लिए Shift+Enter' },
  te: { title: 'Civic Voice సహాయకుడు', ask: 'Civic Voice ను అడగండి', open: 'Civic Voice సహాయకుడిని తెరవండి', close: 'Civic Voice సహాయకుడిని మూసివేయండి', clear: 'చాట్ చరిత్రను తొలగించండి', minimize: 'సహాయకుడిని చిన్నదిగా చూపండి', welcome: 'పాల్గొనడంలో నేను మీకు ఎలా సహాయపడగలను?', intro: 'ప్రతిపాదనలు, ఓటింగ్, ప్రాజెక్టులు లేదా ధృవీకరణ గురించి అడగండి.', suggestions: ['నేను ఎలా ఓటు వేయాలి?', 'ఓటింగ్ ఎప్పుడు ముగుస్తుంది?', 'నా ధృవీకరణ పెండింగ్‌లో ఎందుకు ఉంది?'], thinking: 'ఆలోచిస్తోంది…', notice: 'AI సమాధానాలు తప్పు కావచ్చు. ముఖ్యమైన సమాచారాన్ని స్థానిక అధికారులతో తనిఖీ చేయండి.', report: 'తప్పు సమాధానాన్ని నివేదించండి', placeholder: 'మీ ప్రశ్నను టైప్ చేయండి…', send: 'సందేశం పంపండి', voice: 'వాయిస్ ఇన్‌పుట్ ప్రారంభించండి', stopVoice: 'వాయిస్ ఇన్‌పుట్ ఆపండి', enter: 'పంపడానికి Enter · కొత్త లైన్ కోసం Shift+Enter' }
};

function safeUrl(value) { try { const parsed = new URL(value, window.location.origin); return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : null; } catch { return null; } }
function InlineMarkdown({ text }) {
  const tokens = String(text || '').split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return <>{tokens.map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/); if (link) { const href = safeUrl(link[2]); return href ? <a key={index} href={href} target="_blank" rel="noreferrer" className="font-medium text-civic-blue underline dark:text-sky-300">{link[1]}</a> : link[1]; }
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index} className="rounded bg-black/5 px-1 dark:bg-white/10">{part.slice(1, -1)}</code>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
    return part;
  })}</>;
}
function SafeMarkdown({ text }) {
  const blocks = String(text || '').split(/\n{2,}/).filter(Boolean);
  return <div className="space-y-2 text-sm leading-6">{blocks.map((block, index) => {
    const lines = block.split('\n');
    if (lines.every((line) => /^\s*[-*]\s+/.test(line))) return <ul key={index} className="list-disc space-y-1 pl-5">{lines.map((line, itemIndex) => <li key={itemIndex}><InlineMarkdown text={line.replace(/^\s*[-*]\s+/, '')}/></li>)}</ul>;
    if (lines.every((line) => /^\s*\d+\.\s+/.test(line))) return <ol key={index} className="list-decimal space-y-1 pl-5">{lines.map((line, itemIndex) => <li key={itemIndex}><InlineMarkdown text={line.replace(/^\s*\d+\.\s+/, '')}/></li>)}</ol>;
    const heading = lines.length === 1 && block.match(/^(#{1,3})\s+(.+)$/);
    if (heading) { const Heading = `h${Math.min(4, heading[1].length + 1)}`; return <Heading key={index} className="font-bold"><InlineMarkdown text={heading[2]}/></Heading>; }
    return <p key={index}>{lines.map((line, lineIndex) => <span key={lineIndex}>{lineIndex > 0 && <br/>}<InlineMarkdown text={line}/></span>)}</p>;
  })}</div>;
}

export default function ChatWidget() {
  const { i18n } = useTranslation(); const token = useAuthStore((state) => state.accessToken);
  const locale = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0]; const labels = assistantCopy[locale] || assistantCopy.en;
  const [open, setOpen] = useState(false); const [messages, setMessages] = useState([]); const [sessionId, setSessionId] = useState(null); const [input, setInput] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [retryText, setRetryText] = useState(''); const [listening, setListening] = useState(false); const [speaking, setSpeaking] = useState(false); const [copiedId, setCopiedId] = useState(null);
  const listRef = useRef(null); const inputRef = useRef(null); const recognitionRef = useRef(null);

  useEffect(() => { if (!token) { setMessages([]); setSessionId(null); return; } let active = true; axiosClient.get('/ai/chat/history').then((r) => { if (!active) return; const history = unwrap(r); setSessionId(history?.sessionId || null); setMessages((history?.messages || []).map((item) => ({ id: `${item.at}-${item.role}`, role: item.role === 'model' ? 'assistant' : 'user', content: item.content }))); }).catch(() => {}); return () => { active = false; }; }, [token]);
  useEffect(() => { if (open) { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); inputRef.current?.focus(); } }, [messages, busy, open]);
  useEffect(() => () => { recognitionRef.current?.stop?.(); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);

  const send = useCallback(async (value) => {
    const question = String(value || '').trim(); if (!question || busy) return;
    const userMessage = { id: `user-${Date.now()}`, role: 'user', content: question };
    setMessages((current) => [...current, userMessage]); setInput(''); setError(''); setRetryText(''); setBusy(true);
    try {
      const response = unwrap(await axiosClient.post('/ai/chat', { message: question, sessionId, language: (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0] }));
      setSessionId(response?.sessionId || sessionId);
      setMessages((current) => [...current, { id: `assistant-${Date.now()}`, role: 'assistant', content: response?.answer || response?.response || 'I could not create an answer. Please try again.' }]);
    } catch (err) {
      const status = err?.response?.status;
      setError(status === 429 ? 'The assistant is busy right now. Wait a moment and try again.' : status >= 500 ? 'The assistant is temporarily unavailable. Your question is ready to retry.' : err?.response?.data?.message || 'Your message could not be sent. Please try again.');
      setRetryText(question);
    } finally { setBusy(false); }
  }, [busy, i18n.language, i18n.resolvedLanguage, sessionId]);

  const clearHistory = async () => {
    if (busy) return;
    try { if (token) await axiosClient.delete('/ai/chat/history'); setMessages([]); setSessionId(null); setError(''); } catch { setError('Chat history could not be cleared. Please try again.'); }
  };
  const toggleVoice = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { setError('Voice input is not available in this browser. You can still type your message.'); return; }
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const recognition = new Recognition(); recognition.lang = i18n.language || 'en'; recognition.interimResults = false; recognition.onresult = (event) => setInput((current) => `${current}${current ? ' ' : ''}${event.results?.[0]?.[0]?.transcript || ''}`); recognition.onerror = () => setError('We could not hear that clearly. Please try again or type your message.'); recognition.onend = () => setListening(false); recognitionRef.current = recognition; setListening(true); recognition.start();
  };
  const readAloud = (text) => { if (!('speechSynthesis' in window)) { setError('Read-aloud is not available in this browser.'); return; } window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = i18n.language || 'en'; utterance.onend = () => setSpeaking(false); utterance.onerror = () => setSpeaking(false); setSpeaking(true); window.speechSynthesis.speak(utterance); };
  const copy = async (id, text) => { try { await navigator.clipboard.writeText(text); setCopiedId(id); window.setTimeout(() => setCopiedId(null), 1600); } catch { setError('Copy is unavailable in this browser.'); } };

  return <>
    {open && <section aria-label={labels.title} onKeyDown={(event)=>{if(event.key==='Escape')setOpen(false);}} className="fixed bottom-24 right-4 z-[70] flex h-[min(700px,calc(100dvh-8rem))] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-civic-line bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:bottom-24 sm:right-6" role="dialog" aria-modal="false" aria-labelledby="assistant-title">
      <header className="flex items-center justify-between gap-2 bg-gradient-to-r from-civic-blue to-civic-teal px-4 py-3 text-white"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-white/15"><Bot size={22}/></span><div><h2 id="assistant-title" className="font-bold">{labels.title}</h2><AIBadge className="bg-white/15 text-white dark:bg-white/15 dark:text-white"/></div></div><div className="flex items-center"><button type="button" aria-label={labels.clear} title={labels.clear} onClick={clearHistory} className="rounded-lg p-2 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><RotateCw size={17}/></button><button type="button" aria-label={labels.minimize} onClick={()=>setOpen(false)} className="rounded-lg p-2 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><Minimize2 size={17}/></button></div></header>
      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite" aria-relevant="additions text">
        {!messages.length&&<div className="py-3"><div className="mb-4 grid size-12 place-items-center rounded-2xl bg-teal-50 text-civic-teal dark:bg-teal-950"><Sparkles size={23}/></div><h3 className="font-bold text-civic-ink dark:text-white">{labels.welcome}</h3><p className="mt-1 text-sm text-civic-muted dark:text-slate-300">{labels.intro}</p><div className="mt-4 flex flex-wrap gap-2">{labels.suggestions.map((item)=><button key={item} type="button" onClick={()=>send(item)} className="rounded-full border border-civic-line px-3 py-2 text-left text-xs font-medium hover:border-civic-teal hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:border-slate-700 dark:hover:bg-slate-800">{item}</button>)}</div></div>}
        {messages.map((item)=><article key={item.id} className={`max-w-[92%] rounded-2xl px-3.5 py-3 ${item.role==='user'?'ml-auto bg-civic-blue text-white':'mr-auto bg-slate-100 text-civic-ink dark:bg-slate-800 dark:text-slate-100'}`}><div className="whitespace-pre-wrap break-words">{item.role==='assistant'?<SafeMarkdown text={item.content}/>:item.content}</div>{item.role==='assistant'&&<div className="mt-2 flex items-center gap-2 border-t border-black/5 pt-2 dark:border-white/10"><button type="button" onClick={()=>copy(item.id,item.content)} aria-label="Copy response" className="rounded p-1 text-xs text-civic-muted hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:hover:bg-white/10">{copiedId===item.id?<Check size={15}/>:<Copy size={15}/>}</button>{'speechSynthesis' in window&&<button type="button" onClick={()=>speaking? (window.speechSynthesis.cancel(),setSpeaking(false)):readAloud(item.content)} aria-label={speaking?'Stop read aloud':'Read response aloud'} className="rounded p-1 text-xs text-civic-muted hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:hover:bg-white/10">{speaking?<VolumeX size={15}/>:<Volume2 size={15}/>}</button>}<span className="ml-auto"><AIBadge className="px-2 py-0.5 text-[9px]"/></span></div>}</article>)}
        {busy&&<div className="mr-auto flex items-center gap-2 rounded-2xl bg-slate-100 px-4 py-3 text-sm text-civic-muted dark:bg-slate-800" role="status"><span className="flex gap-1"><i className="size-1.5 animate-bounce rounded-full bg-civic-teal"/><i className="size-1.5 animate-bounce rounded-full bg-civic-teal [animation-delay:120ms]"/><i className="size-1.5 animate-bounce rounded-full bg-civic-teal [animation-delay:240ms]"/></span>{labels.thinking}</div>}
        {error&&<div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100" role="alert"><p>{error}</p>{retryText&&<Button className="mt-2" variant="secondary" onClick={()=>send(retryText)}>Retry</Button>}</div>}
      </div>
      <div className="border-t border-civic-line p-3 dark:border-slate-700"><div className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{labels.notice} <Link to="/contact?topic=assistant-feedback" className="font-semibold underline">{labels.report}</Link>.</div><form onSubmit={(event)=>{event.preventDefault();send(input);}} className="flex items-end gap-2"><textarea ref={inputRef} value={input} onChange={(event)=>setInput(event.target.value)} onKeyDown={(event)=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();send(input);}}} maxLength={2000} rows={2} placeholder={labels.placeholder} aria-label={labels.placeholder} className="max-h-28 min-h-11 flex-1 resize-y rounded-xl border border-civic-line bg-white px-3 py-2.5 text-sm text-civic-ink placeholder:text-civic-muted focus:border-civic-teal focus:outline-none focus:ring-2 focus:ring-civic-teal/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"/><button type="button" onClick={toggleVoice} aria-label={listening?labels.stopVoice:labels.voice} title={listening?labels.stopVoice:labels.voice} className={`grid size-11 shrink-0 place-items-center rounded-xl border border-civic-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:border-slate-700 ${listening?'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200':'text-civic-muted'}`}>{listening?<MicOff size={18}/>:<Mic size={18}/>}</button><button type="submit" disabled={!input.trim()||busy} aria-label={labels.send} className="grid size-11 shrink-0 place-items-center rounded-xl bg-civic-blue text-white hover:bg-civic-blue-dark disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal"><Send size={18}/></button></form><p className="mt-1 text-right text-[10px] text-civic-muted">{labels.enter}</p></div>
    </section>}
    <button type="button" onClick={()=>setOpen((value)=>!value)} aria-expanded={open} aria-label={open?labels.close:labels.open} className="fixed bottom-5 right-5 z-[70] inline-flex min-h-14 items-center gap-2 rounded-full bg-civic-blue px-5 text-sm font-semibold text-white shadow-xl transition hover:-translate-y-0.5 hover:bg-civic-blue-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-civic-teal/40 dark:bg-sky-700 sm:bottom-6 sm:right-6"><Bot size={21}/><span className="hidden sm:inline">{labels.ask}</span></button>
  </>;
}
