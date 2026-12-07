import React, { useState, useEffect, useCallback } from 'react';
import { AdminSidebar } from '../components/common/AdminSidebar';
import { ConversationMetrics, ConversationAnalyticsSummary } from '../components/admin/ConversationMetrics';
import {
  ConversationsTable,
  ConversationItem,
  ConversationDetail,
} from '../components/admin/ConversationsTable';
import api from '../services/api';

export const ConversationsPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<ConversationAnalyticsSummary | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState<boolean>(true);
  const [isLoadingTable, setIsLoadingTable] = useState<boolean>(true);

  // Filters & Search
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected Conversation Transcript Modal/Drawer
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [transcriptDetail, setTranscriptDetail] = useState<ConversationDetail | null>(null);
  const [isLoadingTranscript, setIsLoadingTranscript] = useState<boolean>(false);

  // Fetch 7-day Analytics Summary
  const fetchAnalytics = useCallback(async () => {
    try {
      setIsLoadingMetrics(true);
      const res = await api.get('/admin/conversations/analytics');
      setAnalytics(res.data);
    } catch (err) {
      console.error('Failed to load conversation analytics:', err);
    } finally {
      setIsLoadingMetrics(false);
    }
  }, []);

  // Fetch Conversation List
  const fetchConversations = useCallback(async () => {
    try {
      setIsLoadingTable(true);
      const params: Record<string, string | boolean> = {};
      if (statusFilter !== 'All') {
        params.result_status = statusFilter;
      }
      if (roleFilter !== 'All') {
        params.user_role = roleFilter;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const res = await api.get('/admin/conversations', { params });
      setConversations(res.data);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    } finally {
      setIsLoadingTable(false);
    }
  }, [statusFilter, roleFilter, searchQuery]);

  // Fetch Individual Transcript
  const handleSelectConversation = async (id: string) => {
    setSelectedId(id);
    setIsLoadingTranscript(true);
    try {
      const res = await api.get(`/admin/conversations/${id}`);
      setTranscriptDetail(res.data);
    } catch (err) {
      console.error('Failed to load conversation transcript:', err);
    } finally {
      setIsLoadingTranscript(false);
    }
  };

  const handleCloseDrawer = () => {
    setSelectedId(null);
    setTranscriptDetail(null);
  };

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Dark Sidebar Navigation */}
      <AdminSidebar
        activeRoute="/admin/conversations"
        onRouteChange={(route) => {
          window.location.href = route;
        }}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200/80 px-8 py-5 flex items-center justify-between sticky top-0 z-10 shadow-xs">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Conversations & Feedback Analytics
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                Screen 5
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Review real-time student inquiries, verify zero-hallucination citations, and identify circular knowledge gaps.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                fetchAnalytics();
                fetchConversations();
              }}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 shadow-2xs"
            >
              <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh Logs
            </button>
          </div>
        </header>

        {/* Page Content Body */}
        <div className="p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* Top 7-Day Metrics Cards */}
          <ConversationMetrics analytics={analytics} isLoading={isLoadingMetrics} />

          {/* Conversations Table */}
          <ConversationsTable
            conversations={conversations}
            isLoading={isLoadingTable}
            selectedConversationId={selectedId}
            onSelectConversation={handleSelectConversation}
            selectedStatusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            selectedRoleFilter={roleFilter}
            onRoleFilterChange={setRoleFilter}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
        </div>
      </main>

      {/* Slide-over Transcript Inspection Drawer */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center font-bold text-sm">
                  💬
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Conversation Transcript</h3>
                  <p className="text-[11px] text-slate-400">ID: {selectedId}</p>
                </div>
              </div>
              <button
                onClick={handleCloseDrawer}
                className="w-8 h-8 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Transcript Messages Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {isLoadingTranscript ? (
                <div className="py-20 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                  <span>Loading full conversation thread...</span>
                </div>
              ) : !transcriptDetail ? (
                <div className="py-20 text-center text-xs text-slate-400">
                  Unable to load transcript.
                </div>
              ) : (
                transcriptDetail.messages.map((m) => {
                  const isUser = m.role === 'user';
                  const isNoSource = m.result_status === 'No source';

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 text-[11px] font-semibold text-slate-400">
                        <span>{isUser ? '👤 Student' : '🤖 Campus Assistant'}</span>
                        <span>•</span>
                        <span>
                          {new Date(m.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div
                        className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                          isUser
                            ? 'bg-teal-700 text-white rounded-tr-none shadow-xs'
                            : 'bg-slate-100 text-slate-800 rounded-tl-none border border-slate-200/80 shadow-2xs'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{m.message_text}</p>

                        {/* If assistant and has status pill */}
                        {!isUser && m.result_status && (
                          <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center justify-between">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isNoSource
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isNoSource ? 'bg-amber-600' : 'bg-emerald-600'
                                }`}
                              />
                              {isNoSource ? 'Knowledge Gap (No source)' : 'Grounded Answer'}
                            </span>

                            {m.feedback && (
                              <div className="flex flex-col items-end gap-1">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                                    m.feedback.rating === 'Helpful'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                                  }`}
                                >
                                  {m.feedback.rating === 'Helpful' ? '👍 Helpful' : '👎 Not helpful'}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Student Feedback Comment Box */}
                        {!isUser && m.feedback && m.feedback.comment && (
                          <div className="mt-2.5 p-2.5 rounded-lg bg-amber-50/80 border border-amber-200/90 text-amber-900 text-[11px] animate-in fade-in">
                            <div className="flex items-center gap-1 font-bold mb-0.5 text-amber-800">
                              <span>💬 Student Feedback Comment:</span>
                            </div>
                            <p className="italic">"{m.feedback.comment}"</p>
                          </div>
                        )}

                        {/* Assistant Source Citations */}
                        {!isUser && m.sources && m.sources.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-200/70 space-y-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Verified Citations:
                            </p>
                            {m.sources.map((src) => (
                              <div
                                key={src.id}
                                className="bg-white/80 border border-slate-200 rounded px-2 py-1 text-[10px] text-teal-800 flex items-center justify-between"
                              >
                                <span className="font-semibold">{src.displayed_reference}</span>
                                <span className="text-slate-400 font-mono text-[9px]">
                                  {(src.relevance_score * 100).toFixed(0)}% match
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
              <span>Overall: <strong className="text-slate-700">{transcriptDetail?.overall_status || 'Answered'}</strong></span>
              <button
                onClick={handleCloseDrawer}
                className="px-4 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-100 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
