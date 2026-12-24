// Production deployment trigger - 2026-04-15
import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Lock, User, ShieldCheck, AlertCircle, Loader2, Eye, EyeOff } from 'lucide-react';

const Login = () => {
  const [staffId, setStaffId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('Disbursement Officer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const apiUrl = import.meta.env.VITE_API_URL || 'https://ojhxryeefkzhgwxwgsxj.supabase.co/functions/v1/disbursement-api';

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await axios.post(`${apiUrl}/api/login`, {
        staffId,
        password,
        role: 'Disbursement Officer'
      });

      localStorage.setItem('user', JSON.stringify(response.data));
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full flex flex-col sm:items-center sm:justify-center bg-[#0a0f1d] relative overflow-hidden font-sans">
      {/* Background Decor */}
      <div className="pointer-events-none absolute top-[-10%] left-[-10%] w-[55%] sm:w-[40%] h-[35%] sm:h-[40%] bg-blue-500/15 blur-[110px] rounded-full animate-pulse"></div>
      <div className="pointer-events-none absolute bottom-[-10%] right-[-10%] w-[55%] sm:w-[40%] h-[35%] sm:h-[40%] bg-emerald-500/15 blur-[110px] rounded-full animate-pulse"></div>

      <div className="w-full flex-1 sm:flex-initial flex flex-col sm:max-w-md sm:px-4 sm:py-6 z-10 transition-all duration-300">
        <div className="w-full flex-1 sm:flex-initial flex flex-col justify-between sm:justify-start bg-slate-900/50 sm:bg-slate-900/40 backdrop-blur-xl sm:border sm:border-white/10 rounded-none sm:rounded-3xl shadow-2xl px-5 py-8 sm:p-8">
          <div className="flex flex-col items-center text-center pt-4 pb-6 sm:pt-0 sm:pb-0 sm:mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-emerald-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-blue-500/25 ring-4 ring-white/5">
              <ShieldCheck className="text-white w-9 h-9" />
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Disbursed</h1>
            <p className="text-slate-400 mt-1.5 text-sm font-semibold tracking-widest uppercase">Officer Portal</p>
            <p className="sm:hidden text-xs text-slate-400 mt-2 max-w-[260px] leading-relaxed">
              Sign in with your Officer ID to verify and disburse loans
            </p>
          </div>

          <form onSubmit={handleLogin} className="my-auto sm:my-0 space-y-5">
            <div>
              <label htmlFor="officer-id" className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 ml-1">Officer ID</label>
              <div className="relative group">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 group-focus-within:text-blue-400 transition-colors" />
                <input
                  id="officer-id"
                  type="text"
                  autoComplete="username"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  className="w-full bg-slate-800/40 border border-slate-700/60 text-white pl-12 pr-4 py-4 sm:py-3.5 text-base rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all placeholder:text-slate-500"
                  placeholder="Enter your ID"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="officer-password" className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 ml-1">Secure Password</label>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 group-focus-within:text-blue-400 transition-colors" />
                <input
                  id="officer-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-800/40 border border-slate-700/60 text-white pl-12 pr-12 py-4 sm:py-3.5 text-base rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all placeholder:text-slate-500"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-200 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-2xl flex items-center gap-3.5">
              <ShieldCheck className="text-blue-400 w-5 h-5 shrink-0" />
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Access Mode</p>
                <p className="text-sm text-blue-300 font-semibold">Disbursement Officer Only</p>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3.5 rounded-xl flex items-center gap-3 text-sm animate-shake">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-emerald-500 text-white py-4 sm:py-3.5 rounded-xl text-base font-bold shadow-xl shadow-blue-500/20 hover:shadow-blue-500/40 hover:scale-[1.01] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Authenticating...
                </>
              ) : (
                'Sign In to Dashboard'
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-800/80 text-center">
            <p className="text-slate-500 text-xs">
              &copy; 2026 Sindhuja Financial Services. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
