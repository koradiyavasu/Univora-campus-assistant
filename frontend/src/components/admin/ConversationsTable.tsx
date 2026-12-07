import React from 'react';

export interface ConversationItem {
  id: string;
  preview_question: string;
  user_role: string;
  result_status: string;
  question_count: number;
  has_feedback: boolean;
  feedback_rating?: string;
  created_at: string;
}

export interface MessageDetail {
  id: string;
  role: 'user' | 'assistant';
  message_text: string;
  result_status?: string;
  created_at: string;
  sources?: {
    id: string;
    displayed_reference: string;
    relevance_score: number;
  }[];
  feedback?: {
    rating: string;
    comment?: string;
  };
}

export interface ConversationDetail {
  id: string;
  session_token: string;
  created_at: string;
  messages: MessageDetail[];
  total_questions: number;
  overall_status: string;
}

interface ConversationsTableProps {
  conversations: ConversationItem[];
  isLoading: boolean;
  selectedConversationId: string | null;
  onSelectConversation: (id: string) => void;
  selectedStatusFilter: string;
  onStatusFilterChange: (status: string) => void;
  selectedRoleFilter: string;
  onRoleFilterChange: (role: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const ConversationsTable: React.FC<ConversationsTableProps> = ({
  conversations,
  isLoading,
  selectedConversationId,
  onSelectConversation,
  selectedStatusFilter,
  onStatusFilterChange,
  selectedRoleFilter,
  onRoleFilterChange,
  searchQuery,
  onSearchChange,
}) => {
  const statusOptions = ['All', 'Answered', 'No source'];
  const roleOptions = ['All', 'Students', 'Faculty', 'Visitors'];

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
      {/* Header Controls: Search & Filter Tabs */}
      <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search questions or inquiries..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-hidden focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 transition-all text-slate-800 placeholder:text-slate-400"
          />
          <svg
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {statusOptions.map((opt) => (
              <button
                key={opt}
                onClick={() => onStatusFilterChange(opt)}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  selectedStatusFilter === opt
                    ? 'bg-white text-slate-800 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          {/* Role Filter */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {roleOptions.map((opt) => (
              <button
                key={opt}
                onClick={() => onRoleFilterChange(opt)}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  selectedRoleFilter === opt
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table Body */}
      {isLoading ? (
        <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
          <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <span>Loading conversations and student logs...</span>
        </div>
      ) : conversations.length === 0 ? (
        <div className="py-16 text-center">
          <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400 mb-3">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-slate-700">No conversations recorded</p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {searchQuery || selectedStatusFilter !== 'All' || selectedRoleFilter !== 'All'
              ? 'No student chats match the current search or status filters.'
              : 'Conversations from students and campus visitors will appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
              <tr>
                <th scope="col" className="px-6 py-3">Inquiry Preview</th>
                <th scope="col" className="px-4 py-3">Audience</th>
                <th scope="col" className="px-4 py-3">Result Status</th>
                <th scope="col" className="px-4 py-3 text-center">Turns</th>
                <th scope="col" className="px-4 py-3">Student Rating</th>
                <th scope="col" className="px-4 py-3">Timestamp</th>
                <th scope="col" className="px-6 py-3 text-right">Transcript</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {conversations.map((c) => {
                const isSelected = selectedConversationId === c.id;
                const isNoSource = c.result_status === 'No source';

                return (
                  <tr
                    key={c.id}
                    onClick={() => onSelectConversation(c.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-teal-50/60 font-medium'
                        : 'hover:bg-slate-50/70'
                    }`}
                  >
                    {/* Inquiry Preview */}
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isNoSource ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                        />
                        <div className="overflow-hidden">
                          <p className="font-semibold text-slate-800 truncate max-w-xs md:max-w-md">
                            {c.preview_question}
                          </p>
                          <p className="text-[11px] text-slate-400">ID: {c.id.slice(0, 8)}...</p>
                        </div>
                      </div>
                    </td>

                    {/* Audience Role */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          c.user_role === 'Faculty'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : c.user_role === 'Visitors'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-teal-50 text-teal-700 border-teal-200'
                        }`}
                      >
                        {c.user_role === 'Faculty'
                          ? '👨‍🏫 Faculty'
                          : c.user_role === 'Visitors'
                          ? '🧭 Visitors'
                          : '🎓 Students'}
                      </span>
                    </td>

                    {/* Result Status */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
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
                        {isNoSource ? 'No source' : 'Answered'}
                      </span>
                    </td>

                    {/* Turns */}
                    <td className="px-4 py-3.5 text-center font-medium text-slate-600">
                      {c.question_count}
                    </td>

                    {/* Feedback Rating */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {c.feedback_rating ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                            c.feedback_rating === 'Helpful'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {c.feedback_rating === 'Helpful' ? '👍 Helpful' : '👎 Not helpful'}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Unrated</span>
                      )}
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                      {new Date(c.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectConversation(c.id);
                        }}
                        className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 hover:underline"
                      >
                        View Transcript
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
