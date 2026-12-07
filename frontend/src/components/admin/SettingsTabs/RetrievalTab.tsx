import React from 'react';

export interface RetrievalTabProps {
  minRelevance: number;
  onChangeMinRelevance: (val: number) => void;
  passagesCount: number;
  onChangePassagesCount: (val: number) => void;
  searchMode: string;
  onChangeSearchMode: (val: string) => void;
}

export const RetrievalTab: React.FC<RetrievalTabProps> = ({
  minRelevance,
  onChangeMinRelevance,
  passagesCount,
  onChangePassagesCount,
  searchMode,
  onChangeSearchMode,
}) => {
  return (
    <div className="space-y-6">
      {/* Minimum Relevance Threshold Slider */}
      <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200/80">
        <div className="flex items-center justify-between mb-2">
          <div>
            <label className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
              Minimum Relevance Score Cutoff
            </label>
            <p className="text-xs text-slate-500 mt-0.5">
              Passages scoring below this cosine similarity threshold will be rejected.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg text-sm font-mono font-bold bg-teal-700 text-white shadow-xs">
            {minRelevance.toFixed(2)}
          </span>
        </div>

        <input
          type="range"
          min="0.40"
          max="0.95"
          step="0.01"
          value={minRelevance}
          onChange={(e) => onChangeMinRelevance(parseFloat(e.target.value))}
          className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-700"
        />

        <div className="flex justify-between text-[11px] text-slate-400 mt-1 font-mono">
          <span>0.40 (Permissive)</span>
          <span className="text-teal-700 font-semibold">0.65 (Recommended Grounding)</span>
          <span>0.95 (Strict)</span>
        </div>
      </div>

      {/* Passages Provided to LLM Slider */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div>
            <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Evidence Passages per Query
            </label>
            <p className="text-xs text-slate-500 mt-0.5">
              Maximum number of top-scoring passages injected into Gemini's context window.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-100 text-slate-800 border border-slate-200">
            {passagesCount} chunks
          </span>
        </div>

        <input
          type="range"
          min="1"
          max="10"
          step="1"
          value={passagesCount}
          onChange={(e) => onChangePassagesCount(parseInt(e.target.value, 10))}
          className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-700"
        />

        <div className="flex justify-between text-[11px] text-slate-400 mt-1 font-mono">
          <span>1 passage</span>
          <span>5 (Optimal)</span>
          <span>10 passages</span>
        </div>
      </div>

      {/* Search Strategy */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
          Retrieval Search Strategy
        </label>
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'Hybrid', title: 'Hybrid Search', desc: 'Vector (768-dim) + Full-Text tsvector' },
            { id: 'Vector', title: 'Vector Only', desc: 'Semantic nearest-neighbor search' },
            { id: 'Keyword', title: 'Keyword Only', desc: 'Exact BM25 inverted index matching' },
          ].map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChangeSearchMode(mode.id)}
              className={`p-3 rounded-xl border text-left transition-all ${
                searchMode === mode.id
                  ? 'border-teal-600 bg-teal-50/50 ring-2 ring-teal-600/20'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-900">{mode.title}</span>
                {searchMode === mode.id && <span className="text-xs text-teal-700 font-bold">✓</span>}
              </div>
              <p className="text-[11px] text-slate-500 leading-tight">{mode.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

