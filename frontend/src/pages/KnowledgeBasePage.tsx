import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import { AdminSidebar } from '../components/common/AdminSidebar';
import { DocumentDropzone } from '../components/admin/DocumentDropzone';
import { WebCrawlerCard } from '../components/admin/WebCrawlerCard';
import { CircularsTable, CircularItem } from '../components/admin/CircularsTable';

export const KnowledgeBasePage: React.FC = () => {
  const [documents, setDocuments] = useState<CircularItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const pollingTimerRef = useRef<number | null>(null);

  const fetchDocuments = useCallback(async (showLoading = false) => {
    if (showLoading) setIsLoading(true);
    setError(null);
    try {
      const response = await api.get<CircularItem[]>('/admin/documents');
      setDocuments(response.data);
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 'Failed to load circulars. Please check backend status.'
      );
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchDocuments(true);
  }, [fetchDocuments]);

  // Auto-polling when any circular is in 'Processing' state
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'Processing');

    if (hasProcessing) {
      // Poll every 3 seconds while background ingestion is active
      pollingTimerRef.current = window.setInterval(() => {
        fetchDocuments(false);
      }, 3000);
    } else if (pollingTimerRef.current) {
      clearInterval(pollingTimerRef.current);
      pollingTimerRef.current = null;
    }

    return () => {
      if (pollingTimerRef.current) {
        clearInterval(pollingTimerRef.current);
      }
    };
  }, [documents, fetchDocuments]);

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans antialiased text-slate-800">
      {/* Left Navigation Sidebar (#092C28) */}
      <AdminSidebar activeRoute="/admin/knowledge" />

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto">
        {/* Top Sticky Header */}
        <header className="bg-white border-b border-slate-200/80 px-8 py-5 flex items-center justify-between sticky top-0 z-20 shadow-xs">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Knowledge Base</h1>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Official university circular ingestion, vector embedding, and document lifecycle console.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => fetchDocuments(true)}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors border border-slate-200"
              title="Refresh circulars"
            >
              <svg
                className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-8 space-y-8 max-w-7xl mx-auto">
          {/* Error Banner */}
          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
              <span>{error}</span>
              <button
                onClick={() => fetchDocuments(true)}
                className="text-xs font-bold underline hover:no-underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* Section 1: Drag-and-Drop Ingestion Dropzone */}
          <DocumentDropzone onUploadSuccess={() => fetchDocuments(false)} />

          {/* Section 2: University Webpage Crawler */}
          <WebCrawlerCard
            documents={documents}
            onCrawlSuccess={() => fetchDocuments(false)}
          />

          {/* Section 3: Circulars Management Table */}
          <CircularsTable
            documents={documents}
            isLoading={isLoading}
            onRefresh={() => fetchDocuments(false)}
          />
        </div>
      </main>
    </div>
  );
};

