import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Send,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  FileText,
  AlertTriangle,
  RotateCw,
  Search,
  ChevronRight
} from 'lucide-react';
import { askRBIAssistant } from '../services/api';

export default function AskRBIView() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Welcome to **Ask RBI**. I am your specialized regulatory research assistant, grounded strictly in the official Reserve Bank of India circulars and directions indexed by this platform.\n\nAsk any question regarding compliance deadlines, capital adequacy, foreign exchange guidelines, or note sorting requirements. I provide verified answers accompanied by official circular references and verbatim quotes.',
      citations: []
    }
  ]);

  const suggestedQuestions = [
    'What are the Note Sorting Machine requirements and deadlines?',
    'What changed regarding online submission of Form A2 and remittance limits?',
    'What is the revised daily minimum Cash Reserve Ratio (CRR) maintenance?',
    'Explain the new rules for Non-Deliverable Derivative Contracts (NDDCs)',
    'What are the Master Directions on Cyber Resilience and Payment Security?'
  ];

  async function handleSend(customPrompt) {
    const textToSend = customPrompt || query;
    if (!textToSend.trim() || loading) return;

    const userMessage = { role: 'user', text: textToSend };
    setMessages((prev) => [...prev, userMessage]);
    setQuery('');
    setLoading(true);

    try {
      const response = await askRBIAssistant(textToSend);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: response.answer,
          citations: response.citations || []
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'An error occurred while querying the regulatory corpus. Please verify the backend connection and try again.',
          citations: []
        }
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#232533]">
        <h1 className="text-2xl font-extrabold text-[#F3F4F6] tracking-tight">
          Ask RBI — Regulatory AI Assistant
        </h1>
      </div>

      {/* Suggested Questions Pill Carousel */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold text-[#828D9F] uppercase tracking-wider">
          Suggested Compliance Research Queries:
        </span>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          {suggestedQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(q)}
              className="px-3 py-2 rounded-xl border border-[#232533] bg-[#13141C] hover:bg-[#0F1015] hover:border-blue-400 text-[#CBD5E1] font-medium whitespace-nowrap shadow-2xs transition-all text-left"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Conversational Chat Stream */}
      <div className="bg-[#13141C] rounded-2xl border border-[#232533] shadow-2xs overflow-hidden flex flex-col min-h-[480px]">
        
        {/* Messages Container */}
        <div className="flex-1 p-6 space-y-6 overflow-y-auto max-h-[580px]">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-3.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl bg-[#181924] flex items-center justify-center text-teal-300 shrink-0 shadow-2xs">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl p-4 sm:p-5 space-y-3 text-xs sm:text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white font-medium shadow-2xs'
                    : 'bg-[#0F1015] border border-[#232533]/90 text-[#E2E4E9]'
                }`}
              >
                {/* Message Text */}
                <div className="whitespace-pre-wrap space-y-2 font-normal">
                  {m.text}
                </div>

                {/* Citations Box (If Assistant returned circular references) */}
                {m.citations && m.citations.length > 0 && (
                  <div className="pt-3 border-t border-[#232533] space-y-2 text-xs">
                    <span className="font-bold text-[#F3F4F6] uppercase tracking-wider text-[10px] block">
                      Referenced RBI Documents & Supporting Evidence:
                    </span>
                    <div className="space-y-2">
                      {m.citations.map((c, cIdx) => (
                        <div key={cIdx} className="p-3 rounded-lg bg-[#13141C] border border-[#232533]/80 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#F3F4F6]">{c.title}</span>
                            <span className="font-mono text-blue-700 font-semibold">{c.ref}</span>
                          </div>
                          {c.quote && (
                            <div className="text-[11px] text-[#94A3B8] italic border-l-2 border-teal-500 pl-2">
                              "{c.quote}"
                            </div>
                          )}
                          <div className="pt-1 flex items-center justify-between text-[11px]">
                            <Link to={`/app/circulars/${c.id}`} className="font-bold text-blue-600 hover:text-blue-800">
                              View Full Brief →
                            </Link>
                            {c.link && (
                              <a href={c.link} target="_blank" rel="noreferrer" className="text-[#828D9F] hover:text-[#CBD5E1] flex items-center gap-1">
                                <span>Official RBI Notice</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3 text-[#828D9F] text-xs p-4 bg-[#0F1015] rounded-xl w-fit">
              <RotateCw className="w-4 h-4 animate-spin text-blue-600" />
              <span>Searching active RBI circular repository & synthesizing grounded answer...</span>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-[#232533] bg-[#0F1015]/50">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask any compliance question (e.g. 'What is the daily maintenance requirement for CRR?')..."
              className="flex-1 px-4 py-3 rounded-xl border border-[#2D3042] text-xs sm:text-sm text-[#F3F4F6] placeholder-slate-400 bg-[#13141C] focus:outline-none focus:border-blue-500"
            />
            <button
              onClick={() => handleSend()}
              disabled={!query.trim() || loading}
              className="px-5 py-3 rounded-xl bg-[#181924] hover:bg-blue-600 disabled:opacity-50 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-2xs"
            >
              <span>Submit</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="pt-2 text-[10px] text-[#64748B] text-center">
            Ask RBI generates answers grounded strictly in indexed notifications. Always verify with official circular links.
          </div>
        </div>

      </div>

    </div>
  );
}
