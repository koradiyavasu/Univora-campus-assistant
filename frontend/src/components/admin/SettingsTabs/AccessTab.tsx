import React from 'react';

export interface AccessTabProps {
  accessMode?: string;
  allowedDomains?: string;
}

export const AccessTab: React.FC<AccessTabProps> = ({
  accessMode = 'Public',
  allowedDomains = 'university.edu',
}) => {
  return (
    <div className="space-y-6">
      {/* Widget Visibility Mode */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Chat Widget Access Scope
          </label>
          <span className="text-xs font-medium text-teal-700 font-mono">Current: {accessMode}</span>
        </div>
        <div className="grid grid-cols-2 gap-4 max-w-lg">
          <div className="p-4 rounded-xl border border-teal-600 bg-teal-50/40 ring-2 ring-teal-600/20">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-900">Public Campus Access</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Open to prospective students, enrolled students, faculty, and campus visitors.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 opacity-60">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-700">Authenticated SSO Only</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-600">
                Enterprise
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Restricted to active students and staff carrying official university credentials.
            </p>
          </div>
        </div>
      </div>

      {/* Allowed Domain Notice */}
      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 max-w-lg">
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
          Authorized Campus Origin
        </label>
        <div className="flex items-center gap-2 mt-1">
          <span className="px-2.5 py-1 rounded-md bg-white border border-slate-300 font-mono text-xs text-slate-800">
            {allowedDomains}
          </span>
          <span className="text-xs text-emerald-700 font-medium">✓ CORS Enabled</span>
        </div>
        <p className="text-[11px] text-slate-400 mt-2">
          The chat widget will mount securely on campus web pages without cross-origin blocks.
        </p>
      </div>
    </div>
  );
};
