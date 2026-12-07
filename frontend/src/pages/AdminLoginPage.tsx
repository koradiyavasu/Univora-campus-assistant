import React, { useState } from 'react';
import api from '../services/api';
import { useAuth, UserProfile } from '../context/AuthContext';

interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

export const AdminLoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState<string>('admin@university.edu');
  const [password, setPassword] = useState<string>('adminpassword123');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.post<LoginResponse>('/admin/auth/login', {
        email: email.trim(),
        password,
      });

      const { access_token, user } = response.data;
      login(access_token, user);

      // Successfully authenticated -> Navigate to Admin Overview
      window.location.href = '/admin/overview';
    } catch (err: any) {
      if (err.response?.data?.detail) {
        setErrorMessage(err.response.data.detail);
      } else if (err.code === 'ERR_NETWORK') {
        setErrorMessage('Cannot connect to backend server. Please verify FastAPI is running on port 8000.');
      } else {
        setErrorMessage('Authentication failed. Please verify your credentials and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-slate-50 font-sans antialiased">
      {/* Left Brand Panel (Deep Teal #0F766E) */}
      <div className="w-full md:w-5/12 bg-teal-800 text-white flex flex-col justify-between p-8 md:p-14 relative overflow-hidden">
        {/* Subtle background decorative shapes */}
        <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-teal-700/40 pointer-events-none blur-2xl" />
        <div className="absolute -left-10 -top-10 w-60 h-60 rounded-full bg-teal-900/40 pointer-events-none blur-xl" />

        {/* Top Logo & Title */}
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center font-bold text-xl text-teal-200 shadow-sm">
              U
            </div>
            <span className="text-2xl font-bold tracking-tight text-white">Univora</span>
          </div>
          <p className="text-teal-200 text-sm font-medium">Smart Campus AI Assistant</p>
        </div>

        {/* Center Blueprint Value Proposition */}
        <div className="my-12 md:my-auto relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-700/60 border border-teal-600/40 text-xs font-medium text-teal-100">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Screen 1 • Admin Panel
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white leading-tight">
            Institutional Knowledge. Grounded in Official Circulars.
          </h1>
          <p className="text-teal-100/90 text-sm md:text-base leading-relaxed">
            Manage official university notices, configure automated citation parameters, and monitor campus queries with zero hallucinations.
          </p>

          <div className="pt-4 border-t border-teal-700/60 grid grid-cols-2 gap-4 text-xs text-teal-200">
            <div>
              <p className="font-semibold text-white">RAG Grounded</p>
              <p className="text-teal-300">Exact page citations</p>
            </div>
            <div>
              <p className="font-semibold text-white">Vector Search</p>
              <p className="text-teal-300">pgvector 768-dim</p>
            </div>
          </div>
        </div>

        {/* Bottom Security Note */}
        <div className="relative z-10 text-xs text-teal-300/80 flex items-center gap-2">
          <svg className="w-4 h-4 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          Authorized University Personnel Only
        </div>
      </div>

      {/* Right Login Card Panel */}
      <div className="w-full md:w-7/12 flex items-center justify-center p-6 md:p-16 bg-white">
        <div className="w-full max-w-md space-y-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Staff Sign In</h2>
            <p className="text-sm text-slate-500 mt-1">
              Enter your official administrative credentials to access the console.
            </p>
          </div>

          {/* Error Alert Banner */}
          {errorMessage && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700 animate-fadeIn">
              <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email Field */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                University Email Address
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@university.edu"
                  required
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent text-sm transition-all shadow-sm"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent text-sm transition-all shadow-sm pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none text-xs font-medium px-1 py-0.5"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span className="text-slate-600 text-xs">Stay signed in on this computer</span>
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 focus:ring-4 focus:ring-teal-700/20 text-white font-medium text-sm transition-all duration-150 shadow-sm flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Verifying credentials...</span>
                </>
              ) : (
                <span>Sign In to Admin Console</span>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials Helper */}
          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 space-y-1">
            <p className="font-semibold text-slate-700">Initial Root Admin Credentials:</p>
            <p className="flex justify-between">
              <span>Email:</span>
              <code className="text-teal-700 font-mono">admin@university.edu</code>
            </p>
            <p className="flex justify-between">
              <span>Password:</span>
              <code className="text-teal-700 font-mono">adminpassword123</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

