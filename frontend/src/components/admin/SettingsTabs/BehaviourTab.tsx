import React from 'react';

export interface BehaviourTabProps {
  welcomeMessage: string;
  onChangeWelcomeMessage: (val: string) => void;
  fallbackMessage: string;
  onChangeFallbackMessage: (val: string) => void;
  modelTier: string;
  onChangeModelTier: (val: string) => void;
}

export const BehaviourTab: React.FC<BehaviourTabProps> = ({
  welcomeMessage,
  onChangeWelcomeMessage,
  fallbackMessage,
  onChangeFallbackMessage,
  modelTier,
  onChangeModelTier,
}) => {
  return (
    <div className="space-y-6">
      {/* Welcome Greeting Message */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
          Welcome Greeting
        </label>
        <textarea
          rows={3}
          value={welcomeMessage}
          onChange={(e) => onChangeWelcomeMessage(e.target.value)}
          placeholder="Hi! Ask me about circulars, exams, fees, or university policies."
          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 text-slate-900 resize-none"
        />
        <p className="text-xs text-slate-500 mt-1">
          The opening message sent to students when they open the chat widget.
        </p>
      </div>

      {/* Fallback Message */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
          Zero-Evidence Fallback Message
        </label>
        <textarea
          rows={3}
          value={fallbackMessage}
          onChange={(e) => onChangeFallbackMessage(e.target.value)}
          placeholder="I could not find that in the official approved circulars. Please contact the administrative office."
          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 text-slate-900 resize-none"
        />
        <p className="text-xs text-amber-700 mt-1 flex items-center gap-1">
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          Strictly returned whenever retrieved passages fail the minimum confidence threshold to prevent AI hallucination.
        </p>
      </div>

      {/* Generation Speed / Tier */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
          Model Inference Tier
        </label>
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <button
            type="button"
            onClick={() => onChangeModelTier('Fast')}
            className={`p-3 rounded-xl border text-left transition-all ${
              modelTier === 'Fast'
                ? 'border-teal-600 bg-teal-50/50 ring-2 ring-teal-600/20'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-900">Fast Tier</span>
              {modelTier === 'Fast' && <span className="text-xs text-teal-700 font-bold">✓</span>}
            </div>
            <p className="text-[11px] text-slate-500">
              gemini-3.5-flash-lite (~1-2s latency)
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeModelTier('Quality')}
            className={`p-3 rounded-xl border text-left transition-all ${
              modelTier === 'Quality'
                ? 'border-teal-600 bg-teal-50/50 ring-2 ring-teal-600/20'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-900">Quality Tier</span>
              {modelTier === 'Quality' && <span className="text-xs text-teal-700 font-bold">✓</span>}
            </div>
            <p className="text-[11px] text-slate-500">
              gemini-3.8-flash (Extended context)
            </p>
          </button>
        </div>
      </div>
    </div>
  );
};

