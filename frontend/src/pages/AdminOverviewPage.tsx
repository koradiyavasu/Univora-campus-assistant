import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AdminSidebar } from '../components/common/AdminSidebar';
import { MetricCard } from '../components/common/MetricCard';
import { RecentProcessingTable, RecentDocumentItem } from '../components/admin/RecentProcessingTable';
import { CircularItem } from '../components/admin/CircularsTable';
import { groupWebsiteDocuments } from '../utils/urlGrouping';
import { NeedsAttentionCard, NeedsAttentionItem } from '../components/admin/NeedsAttentionCard';

interface DashboardData {
  metrics: {
    active_circulars_count: number;
    searchable_chunks_count: number;
    weekly_queries_count: number;
    unanswered_rate_percentage: number;
  };
  system_health: {
    database_connected: boolean;
    vector_extension_ready: boolean;
    ai_service_status: string;
    last_health_check_timestamp: string;
  };
  recent_documents: RecentDocumentItem[];
  needs_attention: NeedsAttentionItem[];
}

export const AdminOverviewPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [recentCirculars, setRecentCirculars] = useState<RecentDocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [overviewResp, docsResp] = await Promise.all([
        api.get<DashboardData>('/admin/dashboard/overview'),
        api.get<CircularItem[]>('/admin/documents'),
      ]);
      setData(overviewResp.data);

      // Group crawled subpages into 1 entry per site alongside uploaded PDF/DOCX/TXT circulars
      const groupedDocs = groupWebsiteDocuments(docsResp.data)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 5)
        .map((d) => ({
          id: d.id,
          title: d.title,
          category: d.category,
          file_format: d.file_format,
          page_count: d.page_count,
          chunk_count: d.chunk_count,
          status: d.status,
          uploaded_at: d.created_at,
        }));
      setRecentCirculars(groupedDocs);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          'Failed to load dashboard overview data. Please verify your backend server.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans antialiased text-slate-800">
      {/* Left Navigation Sidebar (#092C28) */}
      <AdminSidebar activeRoute="/admin/overview" />

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto">
        {/* Top Bar Header */}
        <header className="bg-white border-b border-slate-200/80 px-8 py-5 flex items-center justify-between sticky top-0 z-20 shadow-xs">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Overview Dashboard</h1>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Campus knowledge ingestion, retrieval health, and institutional AI analytics.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchDashboardData}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors border border-slate-200"
              title="Refresh data"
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

            <button
              onClick={() => {
                window.location.href = '/admin/knowledge';
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white shadow-xs transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span>Upload Circular</span>
            </button>
          </div>
        </header>

        {/* Page Content Padding */}
        <div className="p-8 space-y-8 max-w-7xl mx-auto">
          {/* Welcome Notification Banner */}
          <div className="bg-teal-900 text-white p-6 rounded-2xl shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-teal-800 relative overflow-hidden">
            <div className="space-y-1 relative z-10">
              <span className="text-[11px] font-semibold text-teal-300 uppercase tracking-wider">
                Screen 2 • System Command Center
              </span>
              <h2 className="text-xl font-bold text-white">
                Welcome back, {user?.full_name || 'Dr. Mehta'}!
              </h2>
              <p className="text-xs text-teal-100 max-w-2xl leading-relaxed">
                Univora is actively indexing and serving university circulars with strict citation grounding. All student queries are backed by source document evidence.
              </p>
            </div>

            <div className="flex items-center gap-4 relative z-10">
              <div className="px-3.5 py-2 rounded-xl bg-teal-800/80 border border-teal-700 text-center text-xs">
                <p className="text-teal-200 text-[10px] uppercase font-semibold">Active Staff Role</p>
                <p className="font-bold text-white mt-0.5">{user?.role || 'Knowledge Admin'}</p>
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
              <span>{error}</span>
              <button
                onClick={fetchDashboardData}
                className="text-xs font-bold underline hover:no-underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* 4 KPI Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <MetricCard
              title="Active Circulars"
              value={isLoading ? '...' : data?.metrics.active_circulars_count ?? 0}
              subtitle="Approved & searchable"
              icon={
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              }
            />

            <MetricCard
              title="Searchable Chunks"
              value={isLoading ? '...' : data?.metrics.searchable_chunks_count ?? 0}
              subtitle="768-dim vector passages"
              icon={
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                </svg>
              }
            />

            <MetricCard
              title="Weekly Questions"
              value={isLoading ? '...' : data?.metrics.weekly_queries_count ?? 0}
              subtitle="Last 7 rolling days"
              icon={
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
              }
            />

            <MetricCard
              title="Unanswered Rate"
              value={isLoading ? '...' : `${data?.metrics.unanswered_rate_percentage ?? 0}%`}
              subtitle="Zero-hallucination fallbacks"
              trendText={data?.metrics.unanswered_rate_percentage === 0 ? 'Optimal' : undefined}
              isPositiveTrend={true}
              icon={
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
            />
          </div>

          {/* Main Grid: Recent Processing Table (Left) + Needs Attention & System Health (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left 2 Columns: Recent Processing Table */}
            <div className="lg:col-span-2">
              <RecentProcessingTable
                documents={recentCirculars}
                onViewKnowledgeBase={() => {
                  window.location.href = '/admin/knowledge';
                }}
              />
            </div>

            {/* Right 1 Column: Needs Attention + System Health */}
            <div className="space-y-6">
              {/* Needs Attention Widget */}
              <NeedsAttentionCard
                items={data?.needs_attention || []}
                onReviewItem={(id) => {
                  window.location.href = `/admin/knowledge?highlight=${id}`;
                }}
              />

              {/* System Infrastructure Health Card */}
              <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Infrastructure Health
                  </h3>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-slate-600 font-medium">PostgreSQL Database</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Connected
                    </span>
                  </div>

                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-slate-600 font-medium">pgvector Engine</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      768-dim Active
                    </span>
                  </div>

                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-slate-600 font-medium">Google Gemini AI</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                      {data?.system_health.ai_service_status || 'Operational'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                    <span>Evidence Grounding</span>
                    <span>Strict (Threshold: 0.65)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

