import React, { useState, useEffect } from 'react';
import { AdminSidebar } from '../components/common/AdminSidebar';
import { AppearanceTab } from '../components/admin/SettingsTabs/AppearanceTab';
import { BehaviourTab } from '../components/admin/SettingsTabs/BehaviourTab';
import { RetrievalTab } from '../components/admin/SettingsTabs/RetrievalTab';
import { TestChatDrawer } from '../components/admin/TestChatDrawer';
import api from '../services/api';

export interface BotSettingsData {
  id?: number;
  bot_name: string;
  brand_color: string;
  welcome_message: string;
  fallback_message: string;
  min_relevance_score: number;
  passages_per_query: number;
  search_mode: string;
  suggested_questions: any;
  model_tier: string;
}

const DEFAULT_SETTINGS: BotSettingsData = {
  bot_name: 'Univora Campus Assistant',
  brand_color: '#0F766E',
  welcome_message: 'Hello! I am your Smart Campus Assistant. Ask me anything about university circulars, exams, or fees.',
  fallback_message: 'I could not find an official university circular or document that answers this question. Please reach out to the campus administration desk directly.',
  min_relevance_score: 0.65,
  passages_per_query: 5,
  search_mode: 'Hybrid',
  suggested_questions: [
    'When do end-semester examinations begin?',
    'What is the refund policy for academic fees?',
    'What are the campus hostel gate timings?',
  ],
  model_tier: 'Fast',
};

export const BotSettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<BotSettingsData>(DEFAULT_SETTINGS);
  const [initialSettings, setInitialSettings] = useState<BotSettingsData>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<'appearance' | 'behaviour' | 'retrieval'>('appearance');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Compute dirty state (has any field changed?)
  const isDirty = JSON.stringify(settings) !== JSON.stringify(initialSettings);

  const fetchSettings = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.get('/admin/settings');
      const data = res.data;
      const loaded: BotSettingsData = {
        id: data.id,
        bot_name: data.bot_name || DEFAULT_SETTINGS.bot_name,
        brand_color: data.brand_color || DEFAULT_SETTINGS.brand_color,
        welcome_message: data.welcome_message || DEFAULT_SETTINGS.welcome_message,
        fallback_message: data.fallback_message || DEFAULT_SETTINGS.fallback_message,
        min_relevance_score: data.min_relevance_score ?? DEFAULT_SETTINGS.min_relevance_score,
        passages_per_query: data.passages_per_query ?? DEFAULT_SETTINGS.passages_per_query,
        search_mode: data.search_mode || DEFAULT_SETTINGS.search_mode,
        suggested_questions: data.suggested_questions || DEFAULT_SETTINGS.suggested_questions,
        model_tier: data.model_tier || DEFAULT_SETTINGS.model_tier,
      };
      setSettings(loaded);
      setInitialSettings(loaded);
    } catch (err: any) {
      console.error('Failed to load bot settings:', err);
      setErrorMessage(err.response?.data?.detail || 'Failed to fetch bot settings.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    setSaveSuccess(false);

    try {
      const res = await api.put('/admin/settings', settings);
      const data = res.data;
      const saved: BotSettingsData = {
        id: data.id,
        bot_name: data.bot_name,
        brand_color: data.brand_color,
        welcome_message: data.welcome_message,
        fallback_message: data.fallback_message,
        min_relevance_score: data.min_relevance_score,
        passages_per_query: data.passages_per_query,
        search_mode: data.search_mode,
        suggested_questions: data.suggested_questions,
        model_tier: data.model_tier,
      };
      setSettings(saved);
      setInitialSettings(saved);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: any) {
      console.error('Failed to save bot settings:', err);
      setErrorMessage(err.response?.data?.detail || 'Failed to persist bot settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToDefaults = () => {
    if (confirm('Reset all settings to initial loaded state?')) {
      setSettings(initialSettings);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans antialiased text-slate-800">
      {/* Dark Sidebar Navigation */}
      <AdminSidebar activeRoute="/admin/settings" />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Sticky Header */}
        <header className="px-8 py-4 bg-white border-b border-slate-200/80 flex items-center justify-between shrink-0 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-0.5">
              <span>Admin Console</span>
              <span>›</span>
              <span className="text-teal-700">Bot Settings</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Bot Customization & Split-Screen Testing
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {saveSuccess && (
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 animate-in fade-in">
                <span>✓</span> Settings saved successfully!
              </span>
            )}

            <button
              type="button"
              onClick={handleResetToDefaults}
              disabled={!isDirty || isSaving}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              Discard Changes
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={!isDirty || isSaving}
              className={`px-5 py-2 text-xs font-semibold text-white rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer ${
                isDirty
                  ? 'bg-teal-700 hover:bg-teal-800 shadow-teal-900/10 hover:shadow-md'
                  : 'bg-slate-400 cursor-not-allowed opacity-60'
              }`}
            >
              {isSaving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span>💾</span>
                  <span>Save Changes</span>
                  {isDirty && (
                    <span className="w-2 h-2 rounded-full bg-amber-300 animate-pulse" />
                  )}
                </>
              )}
            </button>
          </div>
        </header>

        {errorMessage && (
          <div className="mx-8 mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-rose-500 hover:text-rose-800 font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Split Screen Container */}
        <div className="flex-1 flex overflow-hidden p-6 gap-6">
          {/* Left Column: Settings Configuration Tabs (60% width) */}
          <div className="flex-1 flex flex-col bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
            {/* Tab Navigation Strip */}
            <div className="px-6 pt-4 border-b border-slate-200/80 flex items-center gap-2 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setActiveTab('appearance')}
                className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                  activeTab === 'appearance'
                    ? 'border-teal-700 text-teal-800 bg-white shadow-2xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/60'
                }`}
              >
                <span>🎨</span>
                <span>Appearance</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('behaviour')}
                className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                  activeTab === 'behaviour'
                    ? 'border-teal-700 text-teal-800 bg-white shadow-2xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/60'
                }`}
              >
                <span>🧠</span>
                <span>Behaviour & Fallback</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('retrieval')}
                className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                  activeTab === 'retrieval'
                    ? 'border-teal-700 text-teal-800 bg-white shadow-2xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/60'
                }`}
              >
                <span>🔍</span>
                <span>Retrieval Tuning</span>
              </button>
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {isLoading ? (
                <div className="py-20 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
                  <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                  <span>Loading bot settings...</span>
                </div>
              ) : (
                <>
                  {activeTab === 'appearance' && (
                    <AppearanceTab
                      botName={settings.bot_name}
                      onChangeBotName={(val) =>
                        setSettings((prev) => ({ ...prev, bot_name: val }))
                      }
                      brandColor={settings.brand_color}
                      onChangeBrandColor={(val) =>
                        setSettings((prev) => ({ ...prev, brand_color: val }))
                      }
                      suggestedQuestions={settings.suggested_questions}
                      onChangeSuggestedQuestions={(questions) =>
                        setSettings((prev) => ({ ...prev, suggested_questions: questions }))
                      }
                    />
                  )}

                  {activeTab === 'behaviour' && (
                    <BehaviourTab
                      welcomeMessage={settings.welcome_message}
                      onChangeWelcomeMessage={(val) =>
                        setSettings((prev) => ({ ...prev, welcome_message: val }))
                      }
                      fallbackMessage={settings.fallback_message}
                      onChangeFallbackMessage={(val) =>
                        setSettings((prev) => ({ ...prev, fallback_message: val }))
                      }
                      modelTier={settings.model_tier}
                      onChangeModelTier={(val) =>
                        setSettings((prev) => ({ ...prev, model_tier: val }))
                      }
                    />
                  )}

                  {activeTab === 'retrieval' && (
                    <RetrievalTab
                      minRelevance={settings.min_relevance_score}
                      onChangeMinRelevance={(val) =>
                        setSettings((prev) => ({ ...prev, min_relevance_score: val }))
                      }
                      passagesCount={settings.passages_per_query}
                      onChangePassagesCount={(val) =>
                        setSettings((prev) => ({ ...prev, passages_per_query: val }))
                      }
                      searchMode={settings.search_mode}
                      onChangeSearchMode={(val) =>
                        setSettings((prev) => ({ ...prev, search_mode: val }))
                      }
                    />
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right Column: Live Interactive Test Chat Drawer (40% width) */}
          <div className="w-[420px] lg:w-[460px] shrink-0 h-full">
            <TestChatDrawer
              botName={settings.bot_name}
              brandColor={settings.brand_color}
              welcomeMessage={settings.welcome_message}
              suggestedQuestions={settings.suggested_questions}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default BotSettingsPage;
