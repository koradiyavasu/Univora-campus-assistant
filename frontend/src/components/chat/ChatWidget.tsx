import React, { useState, useEffect, useRef } from 'react';
import api from '../../services/api';
import { SourceCitationCard, ChatCitationItem } from './SourceCitationCard';
import { FeedbackButtons } from './FeedbackButtons';

export type UserRole = 'Students' | 'Faculty' | 'Visitors';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  result_status?: string;
  citations?: ChatCitationItem[];
  conflict_notice?: string;
  latency_ms?: number;
}

export interface ChatWidgetProps {
  embedded?: boolean;
  onClose?: () => void;
}

export const ChatWidget: React.FC<ChatWidgetProps> = ({ embedded = false, onClose }) => {
  const [isOpen, setIsOpen] = useState<boolean>(embedded);
  const [botName, setBotName] = useState<string>('Univora Campus Assistant');
  const [brandColor, setBrandColor] = useState<string>('#0F766E');
  const [welcomeMessage, setWelcomeMessage] = useState<string>(
    'Hello! I am your AI Campus Assistant. Ask me anything about academic circulars, exams, fees, or campus guidelines.'
  );
  const [suggestedQuestions, setSuggestedQuestions] = useState<Record<string, string[]>>({});
  
  // Role Selection State: Starts at null so user must pick their persona first
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const roleOptions: { role: UserRole; icon: string; label: string; desc: string }[] = [
    { role: 'Students', icon: '🎓', label: 'Student', desc: 'Exams, syllabus, attendance, regulations' },
    { role: 'Faculty', icon: '👨‍🏫', label: 'Faculty', desc: 'Teaching duties, circulars, assessments' },
    { role: 'Visitors', icon: '🧭', label: 'Visitor', desc: 'Admissions, campus map, guidelines' },
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading, selectedRole]);

  // Boot config on mount
  useEffect(() => {
    const fetchInitConfig = async () => {
      try {
        const res = await api.get('/chat/init');
        if (res.data) {
          setBotName(res.data.bot_name || 'Univora Campus Assistant');
          setBrandColor(res.data.brand_color || '#0F766E');
          setWelcomeMessage(res.data.welcome_message || welcomeMessage);
          setSuggestedQuestions(res.data.suggested_questions || {});
        }
      } catch (err) {
        console.error('Failed to load chat bootstrap config:', err);
      }
    };
    fetchInitConfig();
  }, []);

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setMessages([]);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isLoading || !selectedRole) return;

    const userMsgId = `user_${Date.now()}`;
    const newMsg: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');
    setIsLoading(true);

    try {
      const res = await api.post('/chat', {
        message: text,
        user_role: selectedRole,
        conversation_id: conversationId || undefined,
      });

      if (res.data) {
        if (!conversationId && res.data.conversation_id) {
          setConversationId(res.data.conversation_id);
        }

        const botMsg: ChatMessage = {
          id: res.data.message_id || `bot_${Date.now()}`,
          sender: 'assistant',
          text: res.data.answer,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          result_status: res.data.result_status,
          citations: res.data.citations || [],
          conflict_notice: res.data.conflict_notice,
          latency_ms: res.data.latency_ms,
        };

        setMessages((prev) => [...prev, botMsg]);
      }
    } catch (err) {
      console.error('Error sending question:', err);
      const errorMsg: ChatMessage = {
        id: `err_${Date.now()}`,
        sender: 'assistant',
        text: 'Sorry, I encountered an issue connecting to the campus knowledge server. Please try again shortly.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        result_status: 'No source',
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([]);
    setConversationId(null);
    setSelectedRole(null);
  };

  // Chips per role
  const roleChips: string[] = selectedRole
    ? suggestedQuestions[selectedRole] ||
      (selectedRole === 'Students'
        ? [
            'What is the minimum attendance required for semester exams?',
            'What are the passing mark criteria?',
            'When will terminal semester exams take place?',
          ]
        : selectedRole === 'Faculty'
        ? [
            'What are the continuous assessment submission deadlines?',
            'What are the duty leave entitlement guidelines?',
          ]
        : [
            'What are the general admission eligibility criteria?',
            'What are the campus visiting hours?',
          ])
    : [];

  // Floating button launcher in bottom-right corner
  if (!isOpen && !embedded) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 px-4 py-3 text-white rounded-full shadow-2xl flex items-center gap-2.5 hover:scale-105 active:scale-95 transition-all cursor-pointer font-semibold text-sm border-2 border-white/20"
        style={{ backgroundColor: brandColor }}
      >
        <span className="text-xl">💬</span>
        <span>Ask Campus AI</span>
        <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-pulse" />
      </button>
    );
  }

  return (
    <div
      className={`${
        embedded
          ? 'w-full h-full flex flex-col bg-white rounded-2xl border border-slate-200/80 shadow-md overflow-hidden'
          : 'fixed bottom-6 right-6 z-50 w-[420px] max-w-[calc(100vw-2rem)] h-[620px] max-h-[calc(100vh-4rem)] flex flex-col bg-white rounded-2xl border border-slate-200/90 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200'
      }`}
    >
      {/* Widget Header */}
      <div
        className="p-4 text-white flex items-center justify-between shrink-0 shadow-xs"
        style={{ backgroundColor: brandColor }}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-xs border border-white/20 flex items-center justify-center text-lg font-bold">
            🎓
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight">{botName}</h2>
            <div className="flex items-center gap-1.5 text-[11px] text-teal-100">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
              <span>Grounded in Official Circulars</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {selectedRole && (
            <button
              onClick={handleResetChat}
              title="Change role or reset chat"
              className="w-7 h-7 rounded-lg hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
            >
              🔄
            </button>
          )}
          {!embedded && (
            <button
              onClick={() => {
                setIsOpen(false);
                if (onClose) onClose();
              }}
              title="Minimize chat"
              className="w-7 h-7 rounded-lg hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer text-sm"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Role Switcher Pill Bar (Shown when role is selected) */}
      {selectedRole && (
        <div className="bg-slate-50 border-b border-slate-200/80 px-4 py-2 flex items-center justify-between text-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Audience:
          </span>
          <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
            {(['Students', 'Faculty', 'Visitors'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => setSelectedRole(r)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                  selectedRole === r
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r === 'Students' ? '🎓 Students' : r === 'Faculty' ? '👨‍🏫 Faculty' : '🧭 Visitors'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
        {/* STEP 1: If No Role Selected -> Ask User to Choose Role */}
        {!selectedRole ? (
          <div className="h-full flex flex-col justify-center items-center py-6 px-2 text-center my-auto animate-in fade-in">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-md mb-4"
              style={{ backgroundColor: brandColor }}
            >
              🏛️
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Welcome to {botName}
            </h3>
            <p className="text-xs text-slate-500 max-w-xs mb-6 leading-relaxed">
              Please tell us who you are so we can provide verified circulars and regulations tailored to you:
            </p>

            <div className="w-full max-w-xs space-y-2.5">
              {roleOptions.map((opt) => (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => handleSelectRole(opt.role)}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-white hover:border-teal-600 hover:bg-teal-50/60 hover:shadow-xs transition-all flex items-center gap-3 text-left group cursor-pointer"
                >
                  <span className="text-2xl p-2 rounded-lg bg-slate-100 group-hover:bg-white group-hover:shadow-2xs transition-colors shrink-0">
                    {opt.icon}
                  </span>
                  <div className="flex-1 overflow-hidden">
                    <p className="text-xs font-bold text-slate-800 group-hover:text-teal-900">
                      {opt.label}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {opt.desc}
                    </p>
                  </div>
                  <span className="text-slate-300 group-hover:text-teal-600 font-bold text-base">
                    ›
                  </span>
                </button>
              ))}
            </div>

            <p className="text-[10px] text-slate-400 mt-6">
              🔒 Official circulars are strictly role-gated for accuracy.
            </p>
          </div>
        ) : (
          /* STEP 2: Role is Selected -> Show Message Feed & FAQs */
          <>
            {/* Welcome Message Card */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2 h-2 rounded-full bg-teal-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  {selectedRole} Assistant
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                {welcomeMessage}
              </p>

              {/* Quick Starter Question Chips */}
              {roleChips.length > 0 && messages.length === 0 && (
                <div className="mt-3 pt-3 border-t border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Frequently Asked Questions:
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {roleChips.map((chip, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(chip)}
                        disabled={isLoading}
                        className="text-left text-xs bg-slate-50 hover:bg-teal-50 hover:text-teal-900 border border-slate-200/80 hover:border-teal-300 text-slate-700 px-3 py-2 rounded-xl transition-all shadow-2xs cursor-pointer flex items-center justify-between group"
                      >
                        <span className="line-clamp-1">{chip}</span>
                        <span className="text-slate-400 group-hover:text-teal-700 text-xs ml-1">→</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Message Thread */}
            {messages.map((m) => {
              const isUser = m.sender === 'user';
              return (
                <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-1.5 mb-1 px-1 text-[10px] font-semibold text-slate-400">
                    <span>{isUser ? '👤 You' : '🤖 Campus Assistant'}</span>
                    <span>•</span>
                    <span>{m.timestamp}</span>
                    {!isUser && m.latency_ms && (
                      <span className="text-slate-400 font-mono text-[9px]">
                        ({(m.latency_ms / 1000).toFixed(1)}s)
                      </span>
                    )}
                  </div>

                  {/* Message Bubble */}
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs ${
                      isUser
                        ? 'text-white font-medium rounded-br-xs'
                        : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-xs'
                    }`}
                    style={isUser ? { backgroundColor: brandColor } : {}}
                  >
                    <p className="whitespace-pre-line">{m.text}</p>

                    {/* Conflict Notice if Superseded Circular Exists */}
                    {!isUser && m.conflict_notice && (
                      <div className="mt-2.5 p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-snug">
                        <span className="font-bold">⚠️ Notice: </span>
                        {m.conflict_notice}
                      </div>
                    )}

                    {/* Source Citation Component */}
                    {!isUser && m.citations && m.citations.length > 0 && (
                      <SourceCitationCard citations={m.citations} />
                    )}

                    {/* Feedback Buttons */}
                    {!isUser && m.id && !m.id.startsWith('err_') && (
                      <FeedbackButtons messageId={m.id} />
                    )}
                  </div>
                </div>
              );
            })}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-start gap-2 animate-in fade-in">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-xs px-4 py-3 shadow-xs">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-teal-600 animate-bounce" />
                    <div
                      className="w-2 h-2 rounded-full bg-teal-600 animate-bounce"
                      style={{ animationDelay: '0.15s' }}
                    />
                    <div
                      className="w-2 h-2 rounded-full bg-teal-600 animate-bounce"
                      style={{ animationDelay: '0.3s' }}
                    />
                    <span className="text-[11px] font-medium text-slate-400 ml-1.5">
                      Searching {selectedRole?.toLowerCase()} circulars...
                    </span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar (Enabled only when role is selected) */}
      <div className="p-3 bg-white border-t border-slate-200/80 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isLoading || !selectedRole}
            placeholder={
              !selectedRole
                ? 'Please select your role above first...'
                : `Ask a question for ${selectedRole.toLowerCase()}...`
            }
            className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-teal-600 focus:border-transparent transition-all placeholder:text-slate-400 disabled:opacity-50 text-slate-800"
          />
          <button
            type="submit"
            disabled={isLoading || !inputText.trim() || !selectedRole}
            className="px-4 py-2 text-xs font-semibold text-white rounded-xl shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5 shrink-0"
            style={{ backgroundColor: brandColor }}
          >
            <span>Ask</span>
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
};
