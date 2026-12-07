import React from 'react';

export interface NeedsAttentionItem {
  id: string;
  title: string;
  issue: string;
  created_at: string;
}

export interface NeedsAttentionCardProps {
  items: NeedsAttentionItem[];
  onReviewItem?: (id: string) => void;
}

export const NeedsAttentionCard: React.FC<NeedsAttentionCardProps> = ({
  items,
  onReviewItem,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Needs Attention
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            {items.length} {items.length === 1 ? 'Notice' : 'Notices'}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="p-4 rounded-lg bg-emerald-50/60 border border-emerald-200/70 text-center my-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-1.5 font-bold text-sm">
              ✓
            </div>
            <p className="text-xs font-semibold text-emerald-900">All Circulars Healthy</p>
            <p className="text-[11px] text-emerald-700 mt-0.5">
              Zero failed ingestion jobs or unindexed passages.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 my-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-lg bg-amber-50/50 border border-amber-200/60 flex items-start justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900 line-clamp-1">{item.title}</p>
                  <p className="text-amber-800 mt-0.5 text-[11px]">{item.issue}</p>
                </div>
                {onReviewItem && (
                  <button
                    onClick={() => onReviewItem(item.id)}
                    className="shrink-0 px-2 py-1 rounded bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-medium transition-colors text-[11px]"
                  >
                    Review
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-100">
        Univora automatically alerts you if OCR fails or text extracts 0 vector chunks.
      </p>
    </div>
  );
};

