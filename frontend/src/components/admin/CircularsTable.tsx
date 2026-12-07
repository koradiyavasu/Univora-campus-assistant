import React, { useState } from 'react';
import { StatusBadge } from '../common/StatusBadge';
import api from '../../services/api';
import { groupWebsiteDocuments } from '../../utils/urlGrouping';

export interface CircularItem {
  id: string;
  title: string;
  category: string;
  file_format?: string;
  target_audience?: string;
  status: string;
  version: number;
  page_count: number;
  chunk_count: number;
  created_at: string;
  updated_at: string;
}

export interface CircularsTableProps {
  documents: CircularItem[];
  isLoading: boolean;
  onRefresh: () => void;
}

export const CircularsTable: React.FC<CircularsTableProps> = ({
  documents,
  isLoading,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const categories = ['All', 'Academic', 'Examination', 'Fee', 'Hostel', 'General'];

  // Collapse subpages of the same website into 1 clean row in the Knowledge Base table
  const displayDocs = groupWebsiteDocuments(documents);

  // Filter documents based on search and category
  const filteredDocs = displayDocs.filter((doc) => {
    const matchesSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === 'All' || doc.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleToggleStatus = async (doc: CircularItem) => {
    setActionLoadingId(doc.id);
    const newStatus = doc.status === 'Deactivated' ? 'Ready' : 'Deactivated';
    try {
      await api.patch(`/admin/documents/${doc.id}/status`, {
        status: newStatus,
      });
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to update circular status.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReindex = async (doc: CircularItem) => {
    if (!confirm(`Re-index "${doc.title}"? This will re-parse the document and re-generate vector embeddings.`)) {
      return;
    }
    setActionLoadingId(doc.id);
    try {
      await api.post(`/admin/documents/${doc.id}/reindex`);
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to trigger re-indexing.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col space-y-4 p-6">
      {/* Header and Filter Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Institutional Knowledge Base
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage approved university notices and their vector search indexing status.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:w-72">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search circulars..."
            className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent text-slate-900 placeholder:text-slate-400"
          />
          <svg
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        <span className="text-slate-400 font-medium mr-1 text-[11px] uppercase tracking-wider">
          Filter:
        </span>
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setSelectedCategory(c)}
            className={`px-3 py-1 rounded-full font-medium transition-colors ${
              selectedCategory === c
                ? 'bg-teal-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Circulars Table */}
      {isLoading && documents.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
          <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <span>Loading knowledge base circulars...</span>
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-semibold text-slate-700">No circulars found</p>
          <p className="text-xs text-slate-400 mt-1">
            {searchQuery || selectedCategory !== 'All'
              ? 'No circulars match your current filter criteria.'
              : 'Use the dropzone above to upload your first university circular.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-y border-slate-200/60">
              <tr>
                <th scope="col" className="px-6 py-3">Notice Title</th>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Audience</th>
                <th scope="col" className="px-4 py-3 text-center">Version</th>
                <th scope="col" className="px-4 py-3 text-center">Pages</th>
                <th scope="col" className="px-4 py-3 text-center">Chunks</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Date</th>
                <th scope="col" className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDocs.map((doc) => {
                const isActionBusy = actionLoadingId === doc.id;
                return (
                  <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-7 rounded-md flex items-center justify-center shrink-0 border font-bold text-[10px] tracking-wide ${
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
                        <div className="overflow-hidden">
                          <p className="font-semibold text-slate-900 truncate max-w-xs md:max-w-md">
                            {doc.title}
                          </p>
                          <p className="text-[11px] text-slate-400">ID: {doc.id.slice(0, 8)}...</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                        {doc.category}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                          doc.target_audience === 'Faculty'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : doc.target_audience === 'Visitors'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : doc.target_audience === 'All'
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-teal-50 text-teal-700 border-teal-200'
                        }`}
                      >
                        <span className="text-sm leading-none">
                          {doc.target_audience === 'Faculty'
                            ? '👨‍🏫'
                            : doc.target_audience === 'Visitors'
                            ? '🧭'
                            : doc.target_audience === 'All'
                            ? '🌐'
                            : '🎓'}
                        </span>
                        <span>{doc.target_audience === 'All' ? 'All' : doc.target_audience || 'Students'}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center text-xs font-mono text-slate-600">
                      v{doc.version}
                    </td>
                    <td className="px-4 py-3.5 text-center text-xs text-slate-600">
                      {doc.page_count}
                    </td>
                    <td className="px-4 py-3.5 text-center text-xs font-mono font-semibold text-teal-800">
                      {doc.chunk_count}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={doc.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(doc.created_at)}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {/* Re-index Button */}
                        <button
                          onClick={() => handleReindex(doc)}
                          disabled={isActionBusy || doc.status === 'Processing'}
                          className="px-2.5 py-1 text-xs font-medium rounded text-slate-600 hover:text-teal-800 hover:bg-slate-100 border border-slate-200 transition-colors disabled:opacity-50"
                          title="Re-run text parsing and vector indexing"
                        >
                          Re-index
                        </button>

                        {/* Status Toggle Button (Deactivate / Activate) */}
                        <button
                          onClick={() => handleToggleStatus(doc)}
                          disabled={isActionBusy || doc.status === 'Processing'}
                          className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors disabled:opacity-50 ${
                            doc.status === 'Deactivated'
                              ? 'text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                              : 'text-amber-700 border-amber-300 hover:bg-amber-50'
                          }`}
                        >
                          {doc.status === 'Deactivated' ? 'Activate' : 'Deactivate'}
                        </button>
                      </div>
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

