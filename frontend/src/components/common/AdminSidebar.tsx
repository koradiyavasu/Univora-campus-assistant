import React from 'react';
import { useAuth } from '../../context/AuthContext';

export interface AdminSidebarProps {
  activeRoute: '/admin/overview' | '/admin/knowledge' | '/admin/settings' | '/admin/conversations';
  onRouteChange?: (route: string) => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeRoute,
  onRouteChange,
}) => {
  const { user, logout } = useAuth();

  const handleNavClick = (path: string, e: React.MouseEvent) => {
    e.preventDefault();
    if (onRouteChange) {
      onRouteChange(path);
    } else {
      window.location.href = path;
    }
  };

  const navItems = [
    {
      label: 'Overview',
      path: '/admin/overview',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      ),
    },
    {
      label: 'Knowledge Base',
      path: '/admin/knowledge',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
    },
    {
      label: 'Bot Settings',
      path: '/admin/settings',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      label: 'Conversations',
      path: '/admin/conversations',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      ),
    },
  ];

  // Helper for user avatar initials (e.g. Dr. Mehta -> DM)
  const getInitials = (name?: string) => {
    if (!name) return 'DM';
    const parts = name.split(' ').filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <aside className="w-64 bg-sidebar min-h-screen text-slate-200 flex flex-col justify-between border-r border-teal-950/40 select-none shrink-0">
      {/* Top Header & Brand */}
      <div>
        <div className="p-6 border-b border-teal-900/40">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-600/30 border border-teal-500/40 flex items-center justify-center font-bold text-lg text-teal-300 shadow-inner">
              U
            </div>
            <div>
              <h1 className="font-bold text-white text-base leading-tight tracking-tight">Univora</h1>
              <p className="text-xs text-teal-300/80 font-medium">Campus Admin Console</p>
            </div>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="px-3 py-6">
          <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-teal-400/60 uppercase">
            Menu Navigation
          </div>
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const isActive = activeRoute === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleNavClick(item.path, e)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 relative ${
                    isActive
                      ? 'bg-teal-700/60 text-white shadow-sm border border-teal-600/50'
                      : 'text-slate-300 hover:text-white hover:bg-teal-900/30'
                  }`}
                >
                  <span className={`${isActive ? 'text-teal-200' : 'text-slate-400'}`}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute right-2 w-1.5 h-4 bg-teal-400 rounded-full" />
                  )}
                </a>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom User Card & Logout */}
      <div className="p-4 border-t border-teal-900/40 bg-teal-950/20">
        <div className="flex items-center gap-3 mb-3 px-2">
          <div className="w-9 h-9 rounded-full bg-teal-700 text-teal-100 flex items-center justify-center font-semibold text-xs border border-teal-500/30">
            {getInitials(user?.full_name)}
          </div>
          <div className="overflow-hidden">
            <p className="text-sm font-semibold text-white truncate leading-tight">
              {user?.full_name || 'Dr. Mehta'}
            </p>
            <p className="text-xs text-teal-300/80 truncate">
              {user?.role || 'Knowledge Admin'}
            </p>
          </div>
        </div>

        <button
          onClick={() => logout()}
          className="w-full mt-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-teal-900/50 transition-colors border border-transparent hover:border-teal-800/50"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Sign Out
        </button>
      </div>
    </aside>
  );
};

