import React, { useState } from 'react';

export interface ChatCitationItem {
  document_id?: string;
  document_title: string;
  file_format: string;
  page_number: number;
  relevance_score: number;
  snippet: string;
}

interface SourceCitationCardProps {
  citations: ChatCitationItem[];
}

export const SourceCitationCard: React.FC<SourceCitationCardProps> = ({ citations }) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  if (!citations || citations.length === 0) {
    return null;
  }

  return (
    <div className="mt-2.5 max-w-full">
      {/* Citations Toggle Button */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100/80 border border-teal-200/90 px-3 py-1.5 rounded-lg transition-colors cursor-pointer shadow-2xs"
      >
        <span>📚 {citations.length} Official Source{citations.length > 1 ? 's' : ''} Cited</span>
        <svg
          className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Citations Panel */}
      {isExpanded && (
        <div className="mt-2 space-y-2 bg-white border border-teal-200/90 rounded-xl p-3.5 shadow-xs animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-1.5 mb-2">
            <span>Verified Official Evidence</span>
            <span>Zero-Hallucination Grounding</span>
          </div>

          {citations.map((src, idx) => {
            const format = src.file_format?.toUpperCase() || 'PDF';
            return (
              <div
                key={idx}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs hover:border-teal-200 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {/* Dynamic Format Badge */}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider shrink-0 border ${
                        format === 'DOCX' || format === 'DOC'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : format === 'TXT'
                          ? 'bg-slate-100 text-slate-700 border-slate-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {format}
                    </span>
                    <span className="font-semibold text-slate-900 truncate">
                      {src.document_title}
                    </span>
                  </div>

                  {/* Page Badge */}
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-mono font-bold border border-teal-200/60">
                    Page {src.page_number}
                  </span>
                </div>

                {/* Evidence Excerpt */}
                <p className="text-[11px] text-slate-600 line-clamp-3 italic bg-white/80 p-2 rounded border border-slate-200/60 font-serif">
                  "{src.snippet}"
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
