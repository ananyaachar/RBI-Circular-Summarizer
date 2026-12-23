import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';
import BrandLogo from '../components/BrandLogo';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/app/dashboard';

  const [form, setForm] = useState({ username: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(form.username.trim(), form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent relative z-10 flex flex-col items-center justify-center px-4 font-sans text-[#F3F4F6]">
      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle />
      </div>
      {/* Brand */}
      <Link to="/" className="flex items-center gap-3.5 mb-8 group">
        <BrandLogo className="w-12 h-12 shrink-0 transition-transform duration-200 group-hover:scale-105" />
        <div className="text-left">
          <div className="font-bold text-[#F3F4F6] text-xl sm:text-[22px] leading-tight tracking-tight">RBI Circular Intelligence</div>
          <div className="text-[11px] text-[#94A3B8]">Reserve Bank of India Compliance Platform</div>
        </div>
      </Link>

      {/* Card */}
      <div className="w-full max-w-sm bg-[#13141C] rounded-2xl border border-[#232533] shadow-2xl p-8 text-left">
        <h1 className="text-xl font-bold text-[#F3F4F6] mb-1">Log in</h1>
        <p className="text-sm text-[#94A3B8] mb-6">
          Don't have an account?{' '}
          <Link to="/signup" className="text-[#C8BDF5] font-semibold hover:underline">Sign up</Link>
        </p>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-400">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              autoFocus
              value={form.username}
              onChange={handleChange}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#232533] bg-[#0B0C0E] text-[#F3F4F6] text-sm placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5] focus:ring-1 focus:ring-[#C8BDF5] transition"
              placeholder="e.g. priya.sharma"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={form.password}
                onChange={handleChange}
                required
                className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#232533] bg-[#0B0C0E] text-[#F3F4F6] text-sm placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5] focus:ring-1 focus:ring-[#C8BDF5] transition"
                placeholder="Your password"
              />
              <button
                type="button"
                onClick={() => setShowPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#94A3B8]"
                tabIndex={-1}
                aria-label="Toggle password visibility"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] text-sm font-semibold transition-all disabled:opacity-70 active:scale-[0.98] shadow-md"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{loading ? 'Signing in…' : 'Log in'}</span>
          </button>
        </form>
      </div>

      <p className="mt-6 text-xs text-[#64748B]">
        <Link to="/" className="hover:text-[#C8BDF5] transition-colors">← Back to homepage</Link>
      </p>
    </div>
  );
}
