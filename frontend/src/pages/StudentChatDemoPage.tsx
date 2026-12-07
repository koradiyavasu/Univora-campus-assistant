import React from 'react';
import { ChatWidget } from '../components/chat/ChatWidget';

export const StudentChatDemoPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans relative">
      {/* Clean University Portal Top Navigation */}
      <header className="bg-white border-b border-slate-200/80 shadow-2xs sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center text-xl font-bold">
              🏛️
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-slate-900">
                University Campus Portal
              </h1>
              <p className="text-[11px] text-slate-500">
                Official Student & Staff Services
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Clean Portal Home Body */}
      <main className="flex-1 max-w-4xl mx-auto px-4 py-24 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center text-3xl shadow-xs mb-5">
          🎓
        </div>
        <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Welcome to the Campus Portal
        </h2>
        <p className="text-sm text-slate-600 mt-2 max-w-md leading-relaxed">
          Need information about examinations, academic regulations, syllabus, or campus circulars?
        </p>
        <p className="text-xs font-medium text-teal-700 mt-4 bg-teal-50 border border-teal-200/80 px-4 py-2 rounded-full inline-flex items-center gap-2">
          <span>👇</span> Click the chat button at the bottom-right corner to speak with the AI Assistant!
        </p>
      </main>

      {/* Floating Chat Widget Launcher (Bottom-Right Corner) */}
      <ChatWidget embedded={false} />
    </div>
  );
};
