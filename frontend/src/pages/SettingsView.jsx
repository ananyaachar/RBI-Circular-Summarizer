import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Settings,
  Building2,
  Bell,
  ShieldCheck,
  Database,
  Download,
  CheckCircle2,
  Save,
  Send,
  Sliders,
  FileSpreadsheet,
  Check,
  Palette,
  Activity,
  Lock,
  ArrowRight,
  ArrowLeft
} from 'lucide-react';
import { fetchStats } from '../services/api';
import ThemeToggle from '../components/ThemeToggle';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import MonitoringView from './MonitoringView';

export default function SettingsView() {
  const { theme } = useTheme();
  const { user, isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() =>
    searchParams.get('section') === 'monitoring' ? 'monitoring' : 'general'
  );
  const [profile, setProfile] = useState({
    institutionType: 'COMMERCIAL',
    institutionName: 'State Bank of India',
    complianceOfficer: 'Senior Compliance Director',
    officerEmail: 'compliance@bank.in',
    notifyMustOnly: false,
    bridgeSyncEnabled: true,
    strictVerbatimCheck: true
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [stats, setStats] = useState(null);

  const personalPrefsKey = user?.username
    ? `rbi_user_prefs_${user.username}`
    : 'rbi_user_prefs';

  useEffect(() => {
    try {
      if (isAdmin) {
        const stored = localStorage.getItem('rbi_platform_settings');
        if (stored) {
          setProfile((prev) => ({ ...prev, ...JSON.parse(stored) }));
        }
      } else {
        const storedPersonal = localStorage.getItem(personalPrefsKey);
        if (storedPersonal) {
          const parsed = JSON.parse(storedPersonal);
          setProfile((prev) => ({
            ...prev,
            notifyMustOnly: Boolean(parsed.notifyMustOnly),
          }));
        }
      }
    } catch (e) {
      console.warn('Failed to load settings:', e);
    }

    if (isAdmin) {
      fetchStats().then(setStats).catch(() => null);
    } else {
      setStats(null);
    }
  }, [isAdmin, personalPrefsKey]);

  function handleSave(e) {
    e.preventDefault();
    try {
      if (isAdmin) {
        localStorage.setItem('rbi_platform_settings', JSON.stringify(profile));
      } else {
        localStorage.setItem(
          personalPrefsKey,
          JSON.stringify({ notifyMustOnly: Boolean(profile.notifyMustOnly) })
        );
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      console.warn('Failed to save settings:', e);
    }
  }

  function downloadComplianceCSV() {
    window.open('/api/export-deadlines-csv', '_blank');
  }

  function switchTab(tab) {
    setActiveTab(tab);
    if (tab === 'monitoring') {
      setSearchParams({ section: 'monitoring' }, { replace: true });
    } else if (searchParams.has('section')) {
      setSearchParams({}, { replace: true });
    }
  }

  if (isAdmin && activeTab === 'monitoring') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <button
            type="button"
            onClick={() => switchTab('general')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#94A3B8] hover:text-[#F3F4F6] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Settings Preferences</span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#C8BDF5]/15 text-[#C8BDF5] border border-[#C8BDF5]/30">
            <Lock className="w-3 h-3" />
            <span>Admin Only • System Monitoring</span>
          </span>
        </div>

        <MonitoringView />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 tracking-wider uppercase mb-1">
              <Sliders className="w-4 h-4 text-[#C8BDF5]" />
              <span>{isAdmin ? 'Enterprise Configuration' : 'Personal Settings'}</span>
            </div>
            <h1 className="text-2xl font-bold text-[#F3F4F6] tracking-tight">
              {isAdmin ? 'Platform & Institutional Settings' : 'Settings & Preferences'}
            </h1>
            <p className="text-sm text-[#828D9F] mt-1">
              {isAdmin
                ? "Customize your institution's regulatory scope, Bridge forum relay credentials, and notification thresholds."
                : 'Manage your workspace appearance and preferences saved in this browser.'}
            </p>
          </div>

          {savedSuccess && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold animate-fade-in">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Settings Saved</span>
            </div>
          )}
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 pt-3 border-t border-[#1E202B] text-xs">
            <button
              type="button"
              onClick={() => switchTab('general')}
              className="px-3.5 py-1.5 rounded-lg bg-[#C8BDF5] text-[#0B0C0E] font-semibold cursor-pointer"
            >
              Platform Preferences
            </button>
            <button
              type="button"
              onClick={() => switchTab('monitoring')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F1015] hover:bg-[#181924] text-[#CBD5E1] hover:text-[#F3F4F6] border border-[#232533] font-semibold transition-colors cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-[#C8BDF5]" />
              <span>System Monitoring</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] uppercase font-bold bg-[#C8BDF5]/15 text-[#C8BDF5] border border-[#C8BDF5]/30">
                Admin
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Appearance / Interface Theme */}
      <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#181A25] border border-[#282B3C] flex items-center justify-center text-[#C8BDF5] shrink-0 mt-0.5">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#F3F4F6]">Workspace Appearance</h2>
            <p className="text-xs text-[#828D9F] mt-0.5">
              Switch between Light and Dark blurred glass themes across all dashboard and analytics pages (currently <span className="font-semibold text-[#C8BDF5] capitalize">{theme}</span>).
            </p>
          </div>
        </div>
        <ThemeToggle className="self-start sm:self-center shrink-0" />
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Regular User: Personal Preferences Only */}
        {!isAdmin && (
          <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#1E202B]">
              <Bell className="w-5 h-5 text-[#CBD5E1]" />
              <div>
                <h2 className="text-base font-bold text-[#F3F4F6]">Personal Preferences</h2>
                <p className="text-xs text-[#828D9F]">
                  Saved locally in this browser for your account. Does not send external notifications or change platform-wide settings.
                </p>
              </div>
            </div>

            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#232533] bg-[#0F1015] cursor-pointer">
              <input
                type="checkbox"
                checked={profile.notifyMustOnly}
                onChange={(e) => setProfile({ ...profile, notifyMustOnly: e.target.checked })}
                className="mt-1 w-4 h-4 text-[#C8BDF5] border-[#2D3042] rounded focus:ring-teal-500"
              />
              <div className="text-xs">
                <span className="font-semibold text-[#F3F4F6] block">Prefer Mandatory (MUST) Directives</span>
                <span className="text-[#828D9F]">
                  Stores your preference to focus on mandatory statutory directives (browser-local only; no email or push alerts are sent).
                </span>
              </div>
            </label>
          </div>
        )}

        {/* Admin-Only Platform Sections */}
        {isAdmin && (
          <>
            {/* Section 1: Regulated Entity Profile */}
        <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#1E202B]">
            <Building2 className="w-5 h-5 text-[#CBD5E1]" />
            <div>
              <h2 className="text-base font-bold text-[#F3F4F6]">Institutional Profile</h2>
              <p className="text-xs text-[#828D9F]">
                Determines how circulars and clauses are filtered across the platform.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Regulated Entity Type
              </label>
              <select
                value={profile.institutionType}
                onChange={(e) => setProfile({ ...profile, institutionType: e.target.value })}
                className="w-full px-3 py-2 bg-[#0F1015] border border-[#232533] rounded-lg text-[#E2E4E9] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              >
                <option value="COMMERCIAL">Scheduled Commercial Bank (Public/Private)</option>
                <option value="SFB">Small Finance Bank (SFB)</option>
                <option value="PAYMENTS">Payments Bank</option>
                <option value="NBFC_UPPER">NBFC — Upper / Top Layer</option>
                <option value="NBFC_MIDDLE">NBFC — Middle / Base Layer</option>
                <option value="COOP">Urban / Primary Co-operative Bank</option>
                <option value="FINTECH">FinTech Partner / Payment Aggregator</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Institution Name
              </label>
              <input
                type="text"
                value={profile.institutionName}
                onChange={(e) => setProfile({ ...profile, institutionName: e.target.value })}
                className="w-full px-3 py-2 bg-[#0F1015] border border-[#232533] rounded-lg text-[#E2E4E9] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                placeholder="e.g. HDFC Bank, ICICI, SBI..."
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Principal Compliance Officer
              </label>
              <input
                type="text"
                value={profile.complianceOfficer}
                onChange={(e) => setProfile({ ...profile, complianceOfficer: e.target.value })}
                className="w-full px-3 py-2 bg-[#0F1015] border border-[#232533] rounded-lg text-[#E2E4E9] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Reporting / Alert Email
              </label>
              <input
                type="email"
                value={profile.officerEmail}
                onChange={(e) => setProfile({ ...profile, officerEmail: e.target.value })}
                className="w-full px-3 py-2 bg-[#0F1015] border border-[#232533] rounded-lg text-[#E2E4E9] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              />
            </div>
          </div>
        </div>

        {/* Section 2: AI Verification & Anti-Hallucination Controls */}
        <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#1E202B]">
            <ShieldCheck className="w-5 h-5 text-[#CBD5E1]" />
            <div>
              <h2 className="text-base font-bold text-[#F3F4F6]">Anti-Hallucination Guardrails</h2>
              <p className="text-xs text-[#828D9F]">
                Enforce deterministic verbatim quote verification against raw RBI circular text.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#232533] bg-[#0F1015] cursor-pointer">
              <input
                type="checkbox"
                checked={profile.strictVerbatimCheck}
                onChange={(e) => setProfile({ ...profile, strictVerbatimCheck: e.target.checked })}
                className="mt-1 w-4 h-4 text-[#C8BDF5] border-[#2D3042] rounded focus:ring-teal-500"
              />
              <div className="text-xs">
                <span className="font-semibold text-[#F3F4F6] block">Strict Substring Verification (Recommended)</span>
                <span className="text-[#828D9F]">
                  Flag any LLM-extracted quote that is not found verbatim in the original RBI notification text.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#232533] bg-[#0F1015] cursor-pointer">
              <input
                type="checkbox"
                checked={profile.notifyMustOnly}
                onChange={(e) => setProfile({ ...profile, notifyMustOnly: e.target.checked })}
                className="mt-1 w-4 h-4 text-[#C8BDF5] border-[#2D3042] rounded focus:ring-teal-500"
              />
              <div className="text-xs">
                <span className="font-semibold text-[#F3F4F6] block">Highlight Only Mandatory (MUST) Directives</span>
                <span className="text-[#828D9F]">
                  Suppress informational updates and focus alert feeds exclusively on actionable statutory obligations.
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Section 3: Cosmitude Bridge Gateway Integration */}
        <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#1E202B]">
            <Send className="w-5 h-5 text-[#CBD5E1]" />
            <div>
              <h2 className="text-base font-bold text-[#F3F4F6]">Cosmitude Bridge Gateway</h2>
              <p className="text-xs text-[#828D9F]">
                Live multi-tenant forum publishing relay.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-lg bg-[#0F1015] border border-[#232533]">
              <span className="text-[#64748B] block mb-1">Bridge Forum Channel</span>
              <span className="font-mono font-semibold text-[#E2E4E9] text-sm">#RBICirculars</span>
            </div>
            <div className="p-3 rounded-lg bg-[#0F1015] border border-[#232533]">
              <span className="text-[#64748B] block mb-1">Bridge Forum ID</span>
              <span className="font-mono text-[#E2E4E9] text-xs">35b4fd25-3ae2-482b-b3f8-e50501bf5157</span>
            </div>
          </div>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-[#232533] bg-[#0F1015] cursor-pointer">
            <input
              type="checkbox"
              checked={profile.bridgeSyncEnabled}
              onChange={(e) => setProfile({ ...profile, bridgeSyncEnabled: e.target.checked })}
              className="mt-1 w-4 h-4 text-[#C8BDF5] border-[#2D3042] rounded focus:ring-teal-500"
            />
            <div className="text-xs">
              <span className="font-semibold text-[#F3F4F6] block">Auto-publish new circulars to Cosmitude Bridge</span>
              <span className="text-[#828D9F]">
                Whenever the autonomous RSS watcher detects a new circular, post structured summaries automatically.
              </span>
            </div>
          </label>
        </div>

        {/* Section 4: Export Compliance Audit Pack */}
        <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-[#F3F4F6]">Compliance Audit Export</h3>
            <p className="text-xs text-[#828D9F]">
              Export all {stats?.total_actions || 108} actionable requirements and statutory deadlines as a structured dataset.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadComplianceCSV}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#2D3042] bg-[#13141C] hover:bg-[#0F1015] text-[#CBD5E1] text-xs font-semibold shadow-2xs transition-colors shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#828D9F]" />
            <span>Export Action Checklist (JSON/API)</span>
          </button>
        </div>

        {/* Admin-Only Section: System Monitoring */}
        <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#181A25] border border-[#282B3C] flex items-center justify-center text-[#C8BDF5] shrink-0 mt-0.5">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-[#F3F4F6]">System Monitoring &amp; Ingestion Health</h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#C8BDF5]/15 text-[#C8BDF5] border border-[#C8BDF5]/30">
                    <Lock className="w-2.5 h-2.5" /> Admin Only
                  </span>
                </div>
                <p className="text-xs text-[#828D9F] mt-0.5">
                  Inspect live RSS watcher daemon status, run manual feed polls, monitor Gemini pipeline health, and manage Bridge sync.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => switchTab('monitoring')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] text-xs font-semibold transition-all cursor-pointer"
              >
                <span>Open Monitoring</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <Link
                to="/app/monitoring"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#2D3042] bg-[#0F1015] hover:bg-[#181924] text-[#CBD5E1] text-xs font-semibold transition-colors"
                title="Open System Monitoring in full view"
              >
                <span>Full Page</span>
              </Link>
            </div>
          </div>
          </>
        )}

        {/* Save Bar */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#C8BDF5] text-[#0B0C0E] font-semibold text-xs font-semibold hover:bg-slate-800 shadow-xs transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{isAdmin ? 'Save Platform Preferences' : 'Save Personal Preferences'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
