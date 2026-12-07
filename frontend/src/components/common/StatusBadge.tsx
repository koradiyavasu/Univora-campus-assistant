import React from 'react';

export type DocumentLifecycleStatus = 'Ready' | 'Processing' | 'Failed' | 'Deactivated' | 'Active';

export interface StatusBadgeProps {
  status: DocumentLifecycleStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'sm' }) => {
  const normalizedStatus = status.toLowerCase();

  const sizeClasses = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  if (normalizedStatus === 'ready' || normalizedStatus === 'active') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 ${sizeClasses}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        {status}
      </span>
    );
  }

  if (normalizedStatus === 'processing') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200 ${sizeClasses}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
        Processing
      </span>
    );
  }

  if (normalizedStatus === 'failed') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-medium rounded-full bg-red-50 text-red-700 border border-red-200 ${sizeClasses}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
        Failed
      </span>
    );
  }

  // Fallback / Deactivated
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full bg-slate-100 text-slate-600 border border-slate-200 ${sizeClasses}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
      {status}
    </span>
  );
};

