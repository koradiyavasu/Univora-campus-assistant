import React, { useState } from 'react';

export type RoleCategory = 'Students' | 'Faculty' | 'Visitors';

export interface AppearanceTabProps {
  botName: string;
  onChangeBotName: (val: string) => void;
  brandColor: string;
  onChangeBrandColor: (val: string) => void;
  suggestedQuestions: any; // Can be string[] or { Students: string[], Faculty: string[], Visitors: string[] }
  onChangeSuggestedQuestions: (questions: any) => void;
}

export const AppearanceTab: React.FC<AppearanceTabProps> = ({
  botName,
  onChangeBotName,
  brandColor,
  onChangeBrandColor,
  suggestedQuestions,
  onChangeSuggestedQuestions,
}) => {
  const brandPalette = ['#0F766E', '#0369A1', '#4338CA', '#15803D', '#B45309', '#092C28'];
  const [selectedRoleTab, setSelectedRoleTab] = useState<RoleCategory>('Students');

  // Helper to normalize questions into a role-indexed dictionary
  const getRoleQuestions = (role: RoleCategory): string[] => {
    if (Array.isArray(suggestedQuestions)) {
      if (role === 'Students') return suggestedQuestions;
      if (role === 'Faculty') return ['What are the examination duties for faculty?', 'What are the research grant guidelines?'];
      if (role === 'Visitors') return ['What are the university admission guidelines?', 'What are the campus visiting hours?'];
      return [];
    }
    if (suggestedQuestions && typeof suggestedQuestions === 'object') {
      return suggestedQuestions[role] || [];
    }
    return [];
  };

  const currentQuestions = getRoleQuestions(selectedRoleTab);

  const updateQuestionsForRole = (role: RoleCategory, newQuestions: string[]) => {
    let dict: Record<RoleCategory, string[]>;
    if (Array.isArray(suggestedQuestions)) {
      dict = {
        Students: role === 'Students' ? newQuestions : suggestedQuestions,
        Faculty: role === 'Faculty' ? newQuestions : getRoleQuestions('Faculty'),
        Visitors: role === 'Visitors' ? newQuestions : getRoleQuestions('Visitors'),
      };
    } else if (suggestedQuestions && typeof suggestedQuestions === 'object') {
      dict = {
        ...suggestedQuestions,
        [role]: newQuestions,
      };
    } else {
      dict = {
        Students: role === 'Students' ? newQuestions : [],
        Faculty: role === 'Faculty' ? newQuestions : [],
        Visitors: role === 'Visitors' ? newQuestions : [],
      };
    }
    onChangeSuggestedQuestions(dict);
  };

  const handleQuestionChange = (index: number, value: string) => {
    const updated = [...currentQuestions];
    updated[index] = value;
    updateQuestionsForRole(selectedRoleTab, updated);
  };

  const handleAddQuestion = () => {
    if (currentQuestions.length < 5) {
      updateQuestionsForRole(selectedRoleTab, [...currentQuestions, '']);
    }
  };

  const handleRemoveQuestion = (index: number) => {
    const updated = currentQuestions.filter((_, idx) => idx !== index);
    updateQuestionsForRole(selectedRoleTab, updated);
  };

  return (
    <div className="space-y-6">
      {/* Bot Name Input */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
          Campus Assistant Name
        </label>
        <input
          type="text"
          value={botName}
          onChange={(e) => onChangeBotName(e.target.value)}
          placeholder="e.g. Univora Campus Assistant"
          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent text-slate-900"
        />
        <p className="text-xs text-slate-500 mt-1">
          Displayed in the student chat widget header and conversational welcome greeting.
        </p>
      </div>

      {/* Brand Color Theme */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
          Brand Color Theme
        </label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={brandColor}
            onChange={(e) => onChangeBrandColor(e.target.value)}
            className="w-10 h-10 rounded-lg cursor-pointer border border-slate-300 p-0.5"
          />
          <input
            type="text"
            value={brandColor}
            onChange={(e) => onChangeBrandColor(e.target.value)}
            placeholder="#0F766E"
            className="w-28 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600 uppercase"
          />
          {/* Preset Swatches */}
          <div className="flex items-center gap-1.5 ml-2">
            {brandPalette.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => onChangeBrandColor(color)}
                style={{ backgroundColor: color }}
                className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                  brandColor.toUpperCase() === color.toUpperCase()
                    ? 'ring-2 ring-offset-2 ring-slate-800 scale-110'
                    : 'hover:scale-105'
                }`}
                title={color}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Suggested Starter Questions by Role */}
      <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/80">
        <div className="flex items-center justify-between mb-3">
          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
              Suggested Starter Questions by Audience
            </label>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize suggested question chips for each audience role ({currentQuestions.length}/5).
            </p>
          </div>
          {currentQuestions.length < 5 && (
            <button
              type="button"
              onClick={handleAddQuestion}
              className="px-3 py-1 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 border border-teal-200 rounded-lg transition-colors cursor-pointer"
            >
              + Add Question
            </button>
          )}
        </div>

        {/* Role Sub-tabs */}
        <div className="flex items-center gap-2 mb-4 border-b border-slate-200 pb-2">
          {(['Students', 'Faculty', 'Visitors'] as RoleCategory[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setSelectedRoleTab(role)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                selectedRoleTab === role
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>{role === 'Students' ? '🎓' : role === 'Faculty' ? '👨‍🏫' : '🧭'}</span>
              <span>{role}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedRoleTab === role ? 'bg-teal-800 text-teal-100' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {getRoleQuestions(role).length}
              </span>
            </button>
          ))}
        </div>

        {/* Question Inputs */}
        <div className="space-y-2.5">
          {currentQuestions.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center italic">
              No questions configured for {selectedRoleTab}. Click "+ Add Question" above.
            </p>
          ) : (
            currentQuestions.map((q, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-mono w-5 text-right">{idx + 1}.</span>
                <input
                  type="text"
                  value={q}
                  onChange={(e) => handleQuestionChange(idx, e.target.value)}
                  placeholder={`e.g. Question for ${selectedRoleTab}...`}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600 bg-white"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveQuestion(idx)}
                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center text-xs transition-colors cursor-pointer"
                  title="Remove question"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
