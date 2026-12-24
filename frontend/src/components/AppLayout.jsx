import React, { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Compass,
  Bot,
  CalendarClock,
  GitCompare,
  Bell,
  Settings,
  RotateCw,
  ExternalLink,
  ChevronRight,
  Menu,
  X,
  Building2,
  CheckCircle2,
  Radio,
  Send,
  AlertCircle,
  LogOut,
  User
} from 'lucide-react';
import { fetchWatcherStatus, triggerRefresh, fetchStats } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import BrandLogo from './BrandLogo';

export default function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [watcherStatus, setWatcherStatus] = useState(null);
  const [stats, setStats] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState(null);
  const [refreshType, setRefreshType] = useState('idle');
  const location = useLocation();

  const navItems = [
    { name: 'Overview Dashboard', path: '/app/dashboard', icon: LayoutDashboard },
    { name: 'Circular Explorer', path: '/app/circulars', icon: Compass },
    { name: 'Ask RBI Assistant', path: '/app/ask-rbi', icon: Bot, badge: 'AI' },
    { name: 'Compliance Tracker', path: '/app/deadlines', icon: CalendarClock },
    { name: 'Circular Comparison', path: '/app/comparison', icon: GitCompare },
    { name: 'Regulatory Alerts', path: '/app/alerts', icon: Bell },
    { name: 'Settings', path: '/app/settings', icon: Settings },
  ];

  async function loadStatus() {
    try {
      const [w, s] = await Promise.all([
        isAdmin ? fetchWatcherStatus().catch(() => null) : Promise.resolve(null),
        fetchStats().catch(() => null)
      ]);
      if (w) setWatcherStatus(w);
      if (s) setStats(s);
    } catch (e) {
      console.warn('Status poll error:', e);
    }
  }

  useEffect(() => {
    loadStatus();
    const interval = setInterval(loadStatus, 60000);
    return () => clearInterval(interval);
  }, [isAdmin]);

  async function handleManualRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshType('info');
    setRefreshMessage('Checking RBI RSS Feed...');

    try {
      const res = await triggerRefresh();
      if (res.new_circulars > 0) {
        setRefreshType('success');
        setRefreshMessage(`+${res.new_circulars} new circular(s) ingested!`);
      } else {
        setRefreshType('info');
        setRefreshMessage('Feed is caught up. 0 new items.');
      }
      await loadStatus();
    } catch (err) {
      setRefreshType('error');
      setRefreshMessage('Feed check failed. Try again.');
    } finally {
      setTimeout(() => {
        setRefreshing(false);
        setRefreshMessage(null);
        setRefreshType('idle');
      }, 3500);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-transparent relative z-10 flex flex-col font-sans text-[#F3F4F6] antialiased selection:bg-[#C8BDF5] selection:text-[#0B0C0E]">
      
      {/* Top Header */}
      <header className="navbar-solid sticky top-0 z-40 bg-[#0F1015] border-b border-[#1E202B] h-16 flex items-center justify-between px-4 sm:px-6 shadow-md">
        
        {/* Left: Mobile hamburger & Brand */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F3F4F6] hover:bg-[#161722] lg:hidden transition-colors"
            aria-label="Toggle Sidebar Navigation"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link to="/" className="flex items-center gap-3 group">
            <BrandLogo className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 transition-transform duration-200 group-hover:scale-105" />
            <div className="text-left">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#F3F4F6] text-lg sm:text-[20px] leading-none tracking-tight">
                  RBI Circular Intelligence
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Right: Manual Poll Trigger & User Control */}
        <div className="flex items-center gap-3">
          {/* Status Toast Alert */}
          {refreshMessage && (
            <div
              className={`hidden sm:flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border animate-in fade-in ${
                refreshType === 'success'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : refreshType === 'error'
                  ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                  : 'bg-[#14151F] text-[#C8BDF5] border-[#2E3142]'
              }`}
            >
              {refreshType === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              {refreshType === 'error' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
              {refreshType === 'info' && <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />}
              <span className="font-medium">{refreshMessage}</span>
            </div>
          )}

          {/* Theme Switch (Light / Dark) */}
          <ThemeToggle compact className="sm:hidden" />
          <ThemeToggle className="hidden sm:inline-flex" />

          {/* Sync Trigger Button (Admin Only) */}
          {isAdmin && (
            <button
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#232533] bg-[#13141C] hover:bg-[#181924] hover:border-[#C8BDF5]/40 text-[#F3F4F6] text-xs font-semibold shadow-xs transition-all disabled:opacity-50 active:scale-95"
              title="Trigger immediate check of rbi.org.in notifications_rss.xml"
            >
              <RotateCw className={`w-3.5 h-3.5 text-[#C8BDF5] ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Checking Feed...' : 'Poll Feed'}</span>
            </button>
          )}

          {/* User profile / Logout */}
          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-[#232533]">
              <div className="w-8 h-8 rounded-full bg-[#C8BDF5]/20 text-[#C8BDF5] flex items-center justify-center text-xs font-bold border border-[#C8BDF5]/30">
                {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="hidden xl:block text-left">
                <div className="text-xs font-semibold text-[#F3F4F6] truncate max-w-[120px]">{user.name}</div>
                <div className="text-[10px] text-[#94A3B8] truncate">@{user.username}</div>
              </div>
              <button
                onClick={handleLogout}
                className="p-1.5 text-[#94A3B8] hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                title="Log out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="px-3 py-1.5 rounded-lg bg-[#C8BDF5] text-[#0B0C0E] text-xs font-semibold hover:bg-[#B8A8F0] transition-colors"
            >
              Sign In
            </Link>
          )}
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Left Navigation Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 w-64 bg-[#0F1015] border-r border-[#1E202B] flex flex-col justify-between transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 top-16 shadow-xl lg:shadow-none ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Institutional Scope Header */}
          <div className="p-4 border-b border-[#1E202B] bg-[#13141C]/60 text-left">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#181A25] border border-[#282B3C] flex items-center justify-center text-[#C8BDF5]">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="overflow-hidden">
                <div className="text-xs font-bold text-[#F3F4F6] truncate">
                  Banking Compliance Desk
                </div>
                <div className="text-[10px] text-[#94A3B8] truncate">
                  Scheduled Banks & NBFCs
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 p-3 space-y-1 overflow-y-auto text-left">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold shadow-sm'
                        : 'text-[#94A3B8] hover:text-[#F3F4F6] hover:bg-[#161722]'
                    }`
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] uppercase font-bold tracking-wider bg-[#1B1D29] text-[#C8BDF5] border border-[#2D3044]">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Sidebar Telemetry Footer */}
          <div className="p-4 border-t border-[#1E202B] text-[11px] text-[#94A3B8] space-y-2 bg-[#13141C]/60 text-left">
            <div className="flex items-center justify-between">
              <span>Raw Circulars:</span>
              <span className="font-bold text-[#F3F4F6]">
                {stats ? stats.total_circulars : '--'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Unique Groups:</span>
              <span className="font-bold text-[#F3F4F6]">
                {stats ? stats.total_groups : '--'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>MUST Directives:</span>
              <span className="font-bold text-amber-400">
                {stats ? stats.must_actions : '--'}
              </span>
            </div>
            <div
              className="pt-1 text-[10px] text-[#64748B]"
              title={
                stats?.data_status === 'stale' && !isAdmin
                  ? `Auto-sync is currently paused (last watcher check: ${stats.data_last_checked}). Data updated: ${stats.corpus_last_updated}.`
                  : undefined
              }
            >
              {stats?.data_status === 'live'
                ? `Feed live: ${stats.data_last_checked}`
                : stats?.data_status === 'stale'
                ? isAdmin
                  ? `Watcher: ${stats.data_last_checked} (stale)`
                  : `Data updated: ${stats.corpus_last_updated || stats.data_last_checked}`
                : stats?.corpus_last_updated || stats?.data_last_checked
                ? `Data updated: ${stats.corpus_last_updated || stats.data_last_checked}`
                : 'Loading status...'}
            </div>
          </div>
        </aside>

        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-20 bg-black/60 lg:hidden backdrop-blur-xs"
          />
        )}

        {/* Primary Page Canvas */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full bg-transparent">
          <Outlet context={{ stats, watcherStatus, refreshStatus: loadStatus }} />
        </main>
      </div>

    </div>
  );
}
