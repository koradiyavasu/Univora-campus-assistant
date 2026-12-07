import React, { useState } from 'react';
import api from '../../services/api';
import { CircularItem } from './CircularsTable';
import { groupWebsiteDocuments } from '../../utils/urlGrouping';

interface WebCrawlerCardProps {
  documents: CircularItem[];
  onCrawlSuccess: () => void;
}

interface NewUrlEntry {
  id: string;
  url: string;
  title: string;
  category: string;
  audience: string;
  crawlSubpages: boolean;
  maxPages: number;
  includePaths: string;
  excludePaths: string;
}

export const WebCrawlerCard: React.FC<WebCrawlerCardProps> = ({ documents, onCrawlSuccess }) => {
  // Collapse multi-page crawls of the same site into 1 clean representative URL card
  const crawledPages = groupWebsiteDocuments(
    documents.filter((d) => d.file_format === 'URL' || d.file_format === 'WEB')
  );

  // 10 root URL submissions per calendar day limit
  const DAILY_LIMIT = 10;

  // Track root URL submissions made today (child subpages auto-discovered don't consume manual slots)
  const todayStr = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const storageKey = `univora_daily_crawl_submissions_${todayStr}`;
  const [todaySubmissions, setTodaySubmissions] = useState<number>(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved !== null) {
      const parsed = parseInt(saved, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    // Fallback if pages were crawled earlier today before tracking submissions separately
    const todayDocs = crawledPages.filter((d) => d.created_at && d.created_at.slice(0, 10) === todayStr).length;
    return Math.min(todayDocs, DAILY_LIMIT);
  });

  const remainingToday = Math.max(0, DAILY_LIMIT - todaySubmissions);
  const isDailyLimitReached = remainingToday === 0;

  const [entries, setEntries] = useState<NewUrlEntry[]>([
    {
      id: 'entry-1',
      url: '',
      title: '',
      category: 'Admissions',
      audience: 'All',
      crawlSubpages: false,
      maxPages: 3,
      includePaths: '',
      excludePaths: '',
    },
  ]);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [progressMsg, setProgressMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add another clean URL row
  const handleAddUrlRow = () => {
    if (todaySubmissions + entries.length >= DAILY_LIMIT) {
      setErrorMsg(`Daily limit reached: Maximum ${DAILY_LIMIT} URLs can be added per day.`);
      return;
    }
    setEntries((prev) => [
      ...prev,
      {
        id: `entry-${Date.now()}`,
        url: '',
        title: '',
        category: 'General',
        audience: 'All',
        crawlSubpages: false,
        maxPages: 3,
        includePaths: '',
        excludePaths: '',
      },
    ]);
  };

  // Remove a URL row
  const handleRemoveUrlRow = (id: string) => {
    if (entries.length === 1) {
      setEntries([
        {
          id: `entry-${Date.now()}`,
          url: '',
          title: '',
          category: 'General',
          audience: 'All',
          crawlSubpages: false,
          maxPages: 3,
          includePaths: '',
          excludePaths: '',
        },
      ]);
      return;
    }
    setEntries((prev) => prev.filter((e) => e.id !== id));
  };

  // Update entry field
  const handleUpdateEntry = (id: string, field: keyof NewUrlEntry, value: any) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, [field]: value } : e))
    );
  };

  // Submit new URLs
  const handleCrawlAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const validEntries = entries.filter((e) => e.url.trim() !== '');

    if (validEntries.length === 0) {
      setErrorMsg('Please enter a valid webpage URL.');
      return;
    }

    if (validEntries.length > remainingToday) {
      setErrorMsg(`You can only add ${remainingToday} more URL(s) today. Tomorrow you will get 10 new slots.`);
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    let completedCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < validEntries.length; i++) {
      const item = validEntries[i];
      setProgressMsg(`Crawling: ${item.url.slice(0, 50)}...`);

      const includeList = item.includePaths
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const excludeList = item.excludePaths
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

      try {
        await api.post('/admin/documents/crawl', {
          url: item.url.trim(),
          title: item.title.trim() || undefined,
          category: item.category,
          target_audience: item.audience,
          crawl_subpages: item.crawlSubpages,
          max_pages: item.crawlSubpages ? item.maxPages : 1,
          include_paths: includeList.length > 0 ? includeList : undefined,
          exclude_paths: excludeList.length > 0 ? excludeList : undefined,
        });
        completedCount++;
      } catch (err: any) {
        errors.push(`${item.url}: ${err.response?.data?.detail || 'Connection error'}`);
      }
    }

    setIsSubmitting(false);
    setProgressMsg(null);

    if (completedCount > 0) {
      const nextCount = todaySubmissions + completedCount;
      setTodaySubmissions(nextCount);
      localStorage.setItem(storageKey, String(nextCount));
      setSuccessMsg(
        `Successfully scheduled ${completedCount} university crawl job! Pages are saved one-by-one in the background.`
      );
      setEntries([
        {
          id: `entry-${Date.now()}`,
          url: '',
          title: '',
          category: 'General',
          audience: 'All',
          crawlSubpages: false,
          maxPages: 3,
          includePaths: '',
          excludePaths: '',
        },
      ]);
      onCrawlSuccess();
    }

    if (errors.length > 0) {
      setErrorMsg(`Errors encountered:\n${errors.join('\n')}`);
    }
  };

  // Re-crawl / Sync an existing URL
  const handleReindex = async (docId: string) => {
    try {
      setSyncingId(docId);
      await api.post(`/admin/documents/${docId}/reindex`);
      setSuccessMsg('Re-crawl started! Updating page content and embeddings in background.');
      onCrawlSuccess();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to re-sync webpage.');
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center text-xl font-bold">
            🌐
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Crawl University Web Pages
            </h3>
            <p className="text-xs text-slate-500">
              Add and manage live university website URLs in the knowledge base.
            </p>
          </div>
        </div>

        {/* Daily Quota Counter Badge */}
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              isDailyLimitReached
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            Today's Usage: {todaySubmissions}/{DAILY_LIMIT} URLs ({remainingToday} remaining today)
          </span>
        </div>
      </div>

      {/* SECTION 1: Added University Pages List with Serial Numbers */}
      {crawledPages.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
              <span>Added University Pages</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                {crawledPages.length} Total
              </span>
            </h4>
          </div>

          <div className="grid grid-cols-1 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {crawledPages.map((page, idx) => {
              const isSyncing = syncingId === page.id;
              const serialNumber = idx + 1;

              return (
                <div
                  key={page.id}
                  className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-50/70 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {/* Serial Number Badge: 1, 2, 3... */}
                    <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      {serialNumber}
                    </span>

                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0 mt-0.5">
                      URL
                    </span>

                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {page.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        <span className="font-medium text-emerald-800 bg-emerald-100/60 px-1.5 py-0.2 rounded">
                          {page.category}
                        </span>
                        <span>•</span>
                        <span>Audience: <strong>{page.target_audience || 'All'}</strong></span>
                        <span>•</span>
                        <span>{page.page_count} {page.page_count === 1 ? 'Page' : 'Pages'}</span>
                        <span>•</span>
                        <span>{page.chunk_count} Chunks</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        page.status === 'Ready'
                          ? 'bg-emerald-100 text-emerald-800'
                          : page.status === 'Processing'
                          ? 'bg-amber-100 text-amber-800 animate-pulse'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {page.status}
                    </span>

                    <button
                      type="button"
                      disabled={isSyncing || page.status === 'Processing'}
                      onClick={() => handleReindex(page.id)}
                      className="px-2.5 py-1 text-[11px] font-medium bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 shadow-2xs disabled:opacity-50"
                      title="Re-crawl and update with latest live webpage facts"
                    >
                      <span className={isSyncing ? 'animate-spin' : ''}>🔄</span>
                      <span>{isSyncing ? 'Syncing...' : 'Re-crawl'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: Add New Webpage Form */}
      <form onSubmit={handleCrawlAll} className="space-y-4 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Add New Webpage URL
          </h4>
          <span className="text-[11px] text-slate-500">
            {remainingToday > 0
              ? `${remainingToday} slot(s) remaining for today • Resets tomorrow with 10 slots`
              : 'Today\'s limit reached • 10 new slots will unlock tomorrow'}
          </span>
        </div>

        {/* Input Rows */}
        <div className="space-y-3">
          {entries.map((entry, index) => {
            // Next serial number continues from total added pages: e.g. 1 added -> next is 2
            const nextSerialNumber = crawledPages.length + index + 1;

            return (
              <div
                key={entry.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold shadow-2xs">
                      {nextSerialNumber}
                    </span>
                    Webpage Details
                  </span>

                  {entries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveUrlRow(entry.id)}
                      className="text-slate-400 hover:text-rose-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>✕ Remove</span>
                    </button>
                  )}
                </div>

                {/* URL Input */}
                <div className="relative">
                  <input
                    type="url"
                    required
                    disabled={isDailyLimitReached}
                    value={entry.url}
                    onChange={(e) => handleUpdateEntry(entry.id, 'url', e.target.value)}
                    placeholder="https://www.university.edu/admissions"
                    className="w-full pl-8 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 text-slate-800 placeholder:text-slate-400 disabled:opacity-50"
                  />
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    🔗
                  </span>
                </div>

                {/* Title, Category & Audience Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <input
                      type="text"
                      disabled={isDailyLimitReached}
                      value={entry.title}
                      onChange={(e) => handleUpdateEntry(entry.id, 'title', e.target.value)}
                      placeholder="Page Title (e.g. Admissions Portal)"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-hidden focus:ring-1 focus:ring-emerald-600 text-slate-800 disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <select
                      disabled={isDailyLimitReached}
                      value={entry.category}
                      onChange={(e) => handleUpdateEntry(entry.id, 'category', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-hidden focus:ring-1 focus:ring-emerald-600 text-slate-800 disabled:opacity-50"
                    >
                      <option value="Admissions">Admissions</option>
                      <option value="Academic">Academic</option>
                      <option value="Examination">Examination</option>
                      <option value="Hostel">Hostel</option>
                      <option value="Fee">Fee</option>
                      <option value="General">General</option>
                    </select>
                  </div>

                  <div>
                    <select
                      disabled={isDailyLimitReached}
                      value={entry.audience}
                      onChange={(e) => handleUpdateEntry(entry.id, 'audience', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-hidden focus:ring-1 focus:ring-emerald-600 text-slate-800 disabled:opacity-50"
                    >
                      <option value="All">All Campus Visitors</option>
                      <option value="Students">Students Only</option>
                      <option value="Faculty">Faculty Only</option>
                      <option value="Visitors">Visitors Only</option>
                    </select>
                  </div>
                </div>

                {/* Subpage Crawler Options Accordion / Toggle */}
                <div className="pt-1.5 border-t border-slate-200/60">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={entry.crawlSubpages}
                        onChange={(e) => handleUpdateEntry(entry.id, 'crawlSubpages', e.target.checked)}
                        className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-700">
                        Crawl Linked Subpages (Include / Exclude Filters)
                      </span>
                    </label>
                    {entry.crawlSubpages && (
                      <span className="text-[10px] text-emerald-700 bg-emerald-50 font-bold px-2 py-0.5 rounded border border-emerald-200">
                        {entry.maxPages >= 100 ? 'Full Site (All Pages)' : `Safety Cap: Max ${entry.maxPages} Pages`}
                      </span>
                    )}
                  </div>

                  {entry.crawlSubpages && (
                    <div className="mt-2.5 p-3 bg-white rounded-lg border border-slate-200 space-y-2.5 transition-all">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Max Pages to Crawl
                          </label>
                          <select
                            value={entry.maxPages}
                            onChange={(e) => handleUpdateEntry(entry.id, 'maxPages', parseInt(e.target.value, 10))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800 focus:ring-1 focus:ring-emerald-600"
                          >
                            <option value={1}>1 page (Root only)</option>
                            <option value={3}>3 pages (Root + 2 children)</option>
                            <option value={5}>5 pages (Root + 4 children)</option>
                            <option value={10}>10 pages (Batch)</option>
                            <option value={25}>25 pages (Extended)</option>
                            <option value={100}>All discovered pages (up to 100)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase text-emerald-700 mb-1">
                            Include Path Filters (Optional)
                          </label>
                          <input
                            type="text"
                            value={entry.includePaths}
                            onChange={(e) => handleUpdateEntry(entry.id, 'includePaths', e.target.value)}
                            placeholder="Optional: e.g. admission, fee"
                            className="w-full px-2 py-1.5 bg-emerald-50/30 border border-emerald-200 rounded text-xs text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:ring-emerald-600"
                          />
                          <span className="text-[9px] text-slate-400">Leave blank to include all pages</span>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase text-rose-700 mb-1">
                            Exclude Path Filters (Optional)
                          </label>
                          <input
                            type="text"
                            value={entry.excludePaths}
                            onChange={(e) => handleUpdateEntry(entry.id, 'excludePaths', e.target.value)}
                            placeholder="Optional: e.g. gallery, contact"
                            className="w-full px-2 py-1.5 bg-rose-50/30 border border-rose-200 rounded text-xs text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:ring-rose-500"
                          />
                          <span className="text-[9px] text-slate-400">Leave blank to exclude nothing</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Buttons: Add URL + Crawl */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          {/* Add URL button with slot counter */}
          <button
            type="button"
            onClick={handleAddUrlRow}
            disabled={isSubmitting || todaySubmissions + entries.length >= DAILY_LIMIT}
            className="w-full sm:w-auto px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>➕</span>
            <span>
              Add URL ({todaySubmissions + entries.length}/{DAILY_LIMIT})
            </span>
          </button>

          <button
            type="submit"
            disabled={isSubmitting || isDailyLimitReached || entries.every((e) => !e.url.trim())}
            className="w-full sm:w-auto px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold shadow-xs hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{progressMsg || 'Crawling...'}</span>
              </>
            ) : (
              <>
                <span>🌐</span>
                <span>Crawl & Index URL</span>
              </>
            )}
          </button>
        </div>

        {/* Messages */}
        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 whitespace-pre-line">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
            {successMsg}
          </div>
        )}
      </form>
    </div>
  );
};
