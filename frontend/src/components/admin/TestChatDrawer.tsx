import React, { useState, useRef, useEffect } from 'react';
import api from '../../services/api';

export type UserRole = 'Students' | 'Faculty' | 'Visitors';

export interface SourceCitation {
  document_id?: string;
  document_title: string;
  file_format?: string;
  page_number: number;
  relevance_score: number;
  snippet: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  latency_ms?: number;
  confidence_score?: number;
  result_status?: 'Answered' | 'No source';
  sources?: SourceCitation[];
}

export interface TestChatDrawerProps {
  botName: string;
  brandColor: string;
  welcomeMessage: string;
  suggestedQuestions: any;
}

export const TestChatDrawer: React.FC<TestChatDrawerProps> = ({
  botName,
  brandColor,
  welcomeMessage,
  suggestedQuestions,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [expandedSourceMsgId, setExpandedSourceMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const roleOptions: { role: UserRole; icon: string; label: string; desc: string }[] = [
    { role: 'Students', icon: '🎓', label: 'Student', desc: 'Exams, syllabus, timetable, hostel' },
    { role: 'Faculty', icon: '👨‍🏫', label: 'Faculty', desc: 'Teaching, circulars, duties, grants' },
    { role: 'Visitors', icon: '🧭', label: 'Visitor', desc: 'Admissions, campus map, guidelines' },
  ];

  // Role-specific suggested starter chips
  const getRoleQuestions = (role: UserRole | null): string[] => {
    if (!role) return [];

    // If configured as an audience dictionary in settings
    if (suggestedQuestions && typeof suggestedQuestions === 'object' && !Array.isArray(suggestedQuestions)) {
      const list = suggestedQuestions[role];
      if (Array.isArray(list) && list.length > 0) return list;
    }

    // If flat array (legacy)
    if (role === 'Students' && Array.isArray(suggestedQuestions) && suggestedQuestions.length > 0) {
      return suggestedQuestions;
    }

    // Role defaults
    if (role === 'Students') {
      return ['When do end-semester exams begin?', 'What is the UGC exam guideline?'];
    }
    if (role === 'Faculty') {
      return [
        'What are the faculty examination duties?',
        'What are the research and grant guidelines?',
      ];
    }
    if (role === 'Visitors') {
      return [
        'What are the university admission guidelines?',
        'What are the visitor hours and campus rules?',
      ];
    }
    return [];
  };

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'bot',
        text: `You are connected as ${
          role === 'Students' ? '🎓 Student' : role === 'Faculty' ? '👨‍🏫 Faculty' : '🧭 Visitor'
        }.\n\n${welcomeMessage || 'Ask me anything about approved circulars and guidelines.'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleClearChat = () => {
    setConversationId(null);
    setExpandedSourceMsgId(null);
    setSelectedRole(null);
    setMessages([]);
  };

  const handleSendMessage = async (queryText?: string) => {
    const textToSend = (queryText || inputText).trim();
    if (!textToSend || isLoading) return;

    const currentRole = selectedRole || 'Students';

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!queryText) setInputText('');
    setIsLoading(true);

    try {
      const response = await api.post('/admin/settings/test-chat', {
        message: textToSend,
        user_role: currentRole,
        conversation_id: conversationId || undefined,
      });

      const data = response.data;
      if (data.conversation_id) {
        setConversationId(data.conversation_id);
      }

      const botMessage: ChatMessage = {
        id: data.message_id || `bot-${Date.now()}`,
        sender: 'bot',
        text: data.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        latency_ms: data.latency_ms,
        confidence_score: data.confidence_score,
        result_status: data.result_status,
        sources: data.sources || [],
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.detail || 'Failed to retrieve grounded answer. Please check backend connection.';
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          sender: 'bot',
          text: `⚠️ Error: ${errorMsg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          result_status: 'No source',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
      {/* Test Chat Header */}
      <div className="px-5 py-3.5 bg-white border-b border-slate-200/80 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-xs transition-colors shrink-0"
            style={{ backgroundColor: brandColor || '#0F766E' }}
          >
            {botName ? botName.charAt(0).toUpperCase() : 'U'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900 tracking-tight">
                {botName || 'Univora Assistant'}
              </h3>
              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Preview
              </span>
            </div>
            {selectedRole ? (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                <span>Active role:</span>
                <span className="font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.2 rounded">
                  {selectedRole === 'Students' ? '🎓 Student' : selectedRole === 'Faculty' ? '👨‍🏫 Faculty' : '🧭 Visitor'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedRole(null)}
                  className="text-teal-700 hover:text-teal-900 underline text-[10px] ml-0.5 font-medium cursor-pointer"
                >
                  Change
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">Select audience role to start</p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleClearChat}
          title="Reset conversation and role"
          className="text-xs text-slate-500 hover:text-slate-800 px-2.5 py-1 rounded-md hover:bg-slate-100 transition-colors border border-slate-200/60 font-medium cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Suggested Starter Chips (Active once role is picked) */}
      {selectedRole && getRoleQuestions(selectedRole).length > 0 && messages.length <= 1 && (
        <div className="px-5 py-2.5 bg-slate-100/70 border-b border-slate-200/60 flex items-center gap-2 overflow-x-auto text-xs no-scrollbar">
          <span className="text-[11px] font-semibold text-slate-400 shrink-0">Try asking:</span>
          {getRoleQuestions(selectedRole).map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSendMessage(q)}
              disabled={isLoading}
              className="px-2.5 py-1 rounded-full bg-white text-slate-700 text-[11px] font-medium border border-slate-200 hover:border-teal-400 hover:text-teal-700 hover:bg-teal-50/50 transition-all shrink-0 cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Main Drawer Body */}
      <div className="flex-1 p-5 overflow-y-auto space-y-4">
        {/* Role Selection Screen (Shown when no role has been chosen yet) */}
        {!selectedRole ? (
          <div className="h-full flex flex-col justify-center items-center py-6 px-4 text-center">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white text-xl font-bold shadow-md mb-4"
              style={{ backgroundColor: brandColor || '#0F766E' }}
            >
              {botName ? botName.charAt(0).toUpperCase() : 'U'}
            </div>

            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Welcome to {botName || 'Univora Campus Assistant'}
            </h3>
            <p className="text-xs text-slate-500 max-w-xs mb-6">
              Please choose your role so I can provide official circulars and answers specific to you:
            </p>

            <div className="w-full max-w-sm space-y-2.5">
              {roleOptions.map((opt) => (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => handleSelectRole(opt.role)}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-white hover:border-teal-500 hover:bg-teal-50/50 hover:shadow-xs transition-all flex items-center gap-3 text-left group cursor-pointer"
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
                  <span className="text-slate-300 group-hover:text-teal-600 font-bold text-sm">
                    ›
                  </span>
                </button>
              ))}
            </div>

            <p className="text-[10px] text-slate-400 mt-6">
              Official circulars are strictly role-gated for privacy and accuracy.
            </p>
          </div>
        ) : (
          /* Interactive Message Feed */
          messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                {/* Message Bubble */}
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs transition-all ${
                    isUser
                      ? 'text-white font-medium rounded-br-xs'
                      : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-xs'
                  }`}
                  style={isUser ? { backgroundColor: brandColor || '#0F766E' } : {}}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>

                {/* Timestamp & Admin Telemetry Badges */}
                <div className="flex items-center gap-2 mt-1 px-1">
                  <span className="text-[10px] text-slate-400">{msg.timestamp}</span>

                  {!isUser && msg.latency_ms !== undefined && (
                    <>
                      <span className="text-[10px] font-mono text-slate-500 bg-slate-200/70 px-1.5 py-0.2 rounded">
                        ⚡ {msg.latency_ms} ms
                      </span>
                      {msg.confidence_score !== undefined && (
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.2 rounded ${
                            msg.confidence_score >= 0.75
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : msg.confidence_score >= 0.5
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          Match: {Math.round(msg.confidence_score * 100)}%
                        </span>
                      )}
                    </>
                  )}
                </div>

                {/* Source Citations Drawer for Bot Messages */}
                {!isUser && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 max-w-[90%] w-full">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSourceMsgId(
                          expandedSourceMsgId === msg.id ? null : msg.id
                        )
                      }
                      className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100/70 border border-teal-200/80 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                    >
                      <span>📚 {msg.sources.length} Official Source{msg.sources.length > 1 ? 's' : ''}</span>
                      <span className="text-[10px]">
                        {expandedSourceMsgId === msg.id ? '▲ Hide' : '▼ View Citations'}
                      </span>
                    </button>

                    {expandedSourceMsgId === msg.id && (
                      <div className="mt-1.5 space-y-1.5 bg-white border border-teal-200 rounded-xl p-3 shadow-xs animate-in fade-in duration-150">
                        <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                          Supporting Evidence Passages
                        </p>
                        {msg.sources.map((src, sIdx) => (
                          <div
                            key={sIdx}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider shrink-0 border ${
                                    src.file_format === 'DOCX' || src.file_format === 'DOC'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : src.file_format === 'TXT'
                                      ? 'bg-slate-100 text-slate-700 border-slate-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                  }`}
                                >
                                  {src.file_format || 'PDF'}
                                </span>
                                <span className="font-semibold text-slate-900 truncate">
                                  {src.document_title}
                                </span>
                              </div>
                              <span className="shrink-0 px-2 py-0.5 rounded bg-teal-100/80 text-teal-800 text-[10px] font-mono font-bold">
                                Page {src.page_number}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 line-clamp-3 italic bg-white/70 p-1.5 rounded border border-slate-100">
                              "{src.snippet}"
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* AI Typing Indicator */}
        {isLoading && (
          <div className="flex items-start gap-2">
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

        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div className="p-3 bg-white border-t border-slate-200/80">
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
            onKeyDown={handleKeyDown}
            disabled={isLoading || !selectedRole}
            placeholder={
              !selectedRole
                ? 'Please select your role above first...'
                : `Ask a question for ${selectedRole}...`
            }
            className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-teal-600 focus:border-transparent transition-all placeholder:text-slate-400 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isLoading || !inputText.trim() || !selectedRole}
            className="px-4 py-2 text-xs font-semibold text-white rounded-xl shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5 shrink-0"
            style={{ backgroundColor: brandColor || '#0F766E' }}
          >
            <span>Send</span>
            <span>➤</span>
          </button>
        </form>
        <p className="text-[10px] text-slate-400 mt-1.5 text-center">
          Test chat runs live RAG queries filtered strictly for {selectedRole || 'your chosen role'}.
        </p>
      </div>
    </div>
  );
};

export default TestChatDrawer;
