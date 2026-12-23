import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';
import BrandLogo from '../components/BrandLogo';

export default function SignUpPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', username: '', password: '', confirm: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  }

  const pwMatch = form.password && form.confirm && form.password === form.confirm;
  const pwMismatch = form.confirm && form.password !== form.confirm;

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await register(form.name.trim(), form.username.trim(), form.password);
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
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
        <h1 className="text-xl font-bold text-[#F3F4F6] mb-1">Create account</h1>
        <p className="text-sm text-[#94A3B8] mb-6">
          Already have an account?{' '}
          <Link to="/login" className="text-[#C8BDF5] font-semibold hover:underline">Log in</Link>
        </p>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-400">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5" htmlFor="name">
              Full Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              autoFocus
              value={form.name}
              onChange={handleChange}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#232533] bg-[#0B0C0E] text-[#F3F4F6] text-sm placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5] focus:ring-1 focus:ring-[#C8BDF5] transition"
              placeholder="e.g. Priya Sharma"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              value={form.username}
              onChange={handleChange}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#232533] bg-[#0B0C0E] text-[#F3F4F6] text-sm placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5] focus:ring-1 focus:ring-[#C8BDF5] transition"
              placeholder="e.g. priya.sharma"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">Letters, numbers, _ . - only</p>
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
                autoComplete="new-password"
                value={form.password}
                onChange={handleChange}
                required
                className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#232533] bg-[#0B0C0E] text-[#F3F4F6] text-sm placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5] focus:ring-1 focus:ring-[#C8BDF5] transition"
                placeholder="At least 6 characters"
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

          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5" htmlFor="confirm">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="confirm"
                name="confirm"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.confirm}
                onChange={handleChange}
                required
                className={`w-full px-3.5 py-2.5 pr-10 rounded-lg border text-sm text-[#F3F4F6] placeholder-[#64748B] focus:outline-none focus:ring-1 transition ${
                  pwMismatch
                    ? 'border-rose-500/50 bg-rose-500/10 focus:border-rose-400 focus:ring-rose-400/20'
                    : pwMatch
                    ? 'border-emerald-500/50 bg-emerald-500/10 focus:border-emerald-400 focus:ring-emerald-400/20'
                    : 'border-[#232533] bg-[#0B0C0E] focus:border-[#C8BDF5] focus:ring-[#C8BDF5]'
                }`}
                placeholder="Re-enter password"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                {pwMatch && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                {pwMismatch && <AlertCircle className="w-4 h-4 text-rose-400" />}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || pwMismatch}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] text-sm font-semibold transition-all disabled:opacity-70 active:scale-[0.98] mt-2 shadow-md"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{loading ? 'Creating account…' : 'Create account'}</span>
          </button>
        </form>
      </div>

      <p className="mt-6 text-xs text-[#64748B]">
        <Link to="/" className="hover:text-[#C8BDF5] transition-colors">← Back to homepage</Link>
      </p>
    </div>
  );
}
