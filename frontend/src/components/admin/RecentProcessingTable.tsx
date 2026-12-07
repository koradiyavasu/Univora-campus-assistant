import React from 'react';
import { StatusBadge } from '../common/StatusBadge';

export interface RecentDocumentItem {
  id: string;
  title: string;
  category: string;
  file_format?: string;
  page_count: number;
  chunk_count: number;
  status: string;
  uploaded_at: string;
}

export interface RecentProcessingTableProps {
  documents: RecentDocumentItem[];
  onViewKnowledgeBase?: () => void;
}

export const RecentProcessingTable: React.FC<RecentProcessingTableProps> = ({
  documents,
  onViewKnowledgeBase,
}) => {
  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
      {/* Table Header / Action Row */}
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-slate-900 tracking-tight">Recent Ingestion & Processing</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Latest official notices parsed, chunked, and vector-embedded for campus Q&A.
          </p>
        </div>
        {onViewKnowledgeBase && (
          <button
            onClick={onViewKnowledgeBase}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline flex items-center gap-1"
          >
            <span>View Knowledge Base</span>
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}
      </div>

      {/* Table Body */}
      {documents.length === 0 ? (
        <div className="py-12 px-4 text-center">
          <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto text-slate-400 mb-3">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-slate-700">No circulars processed yet</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
            Upload your first university circular PDF in Screen 3 (Knowledge Base) to index searchable evidence.
          </p>
          {onViewKnowledgeBase && (
            <button
              onClick={onViewKnowledgeBase}
              className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-teal-700 hover:bg-teal-800 text-white transition-colors"
            >
              Go to Knowledge Base
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
              <tr>
                <th scope="col" className="px-5 py-3">Circular Title</th>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3 text-center">Pages</th>
                <th scope="col" className="px-4 py-3 text-center">Chunks</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-5 py-3 text-right">Uploaded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {documents.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-10 h-7 rounded-md flex items-center justify-center shrink-0 border font-bold text-[10px] tracking-wide ${
                          doc.file_format === 'DOCX' || doc.file_format === 'DOC'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : doc.file_format === 'URL' || doc.file_format === 'WEB'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : doc.file_format === 'TXT'
                            ? 'bg-slate-100 text-slate-700 border-slate-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {doc.file_format || 'PDF'}
                      </div>
                      <span className="font-semibold text-slate-900 truncate max-w-xs md:max-w-md">
                        {doc.title}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                      {doc.category}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center text-xs text-slate-600">
                    {doc.page_count}
                  </td>
                  <td className="px-4 py-3.5 text-center text-xs text-slate-600 font-mono">
                    {doc.chunk_count}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={doc.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right text-xs text-slate-500">
                    {formatDate(doc.uploaded_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

