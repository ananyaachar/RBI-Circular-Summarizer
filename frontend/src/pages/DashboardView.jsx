import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, Sparkles, AlertCircle } from 'lucide-react';
import { fetchStats, fetchCirculars, fetchDeadlines, fetchWatcherStatus } from '../services/api';
import { useAuth } from '../context/AuthContext';
import PriorityDeckWidget from '../components/dashboard/PriorityDeckWidget';
import DirectiveRingWidget from '../components/dashboard/DirectiveRingWidget';
import VelocityChartWidget from '../components/dashboard/VelocityChartWidget';
import CorpusScopeWidget from '../components/dashboard/CorpusScopeWidget';
import ActivityMatrixWidget from '../components/dashboard/ActivityMatrixWidget';
import ComplianceQueueWidget from '../components/dashboard/ComplianceQueueWidget';
import QuickAskWidget from '../components/dashboard/QuickAskWidget';

/**
 * Staggered entrance wrapper replicating the smooth card cascade in the reference video.
 */
function StaggerCard({ delay = 0, className = '', children }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(id);
  }, [delay]);

  return (
    <div
      className={className}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? 'translateY(0) scale(1)' : 'translateY(16px) scale(0.98)',
        transition:
          'opacity 560ms cubic-bezier(0.22, 1, 0.36, 1), transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {children}
    </div>
  );
}

export default function DashboardView() {
  const { isAdmin } = useAuth();
  const { stats: outletStats, watcherStatus: outletWatcher } = useOutletContext() || {};
  const [stats, setStats] = useState(outletStats || null);
  const [watcherStatus, setWatcherStatus] = useState(outletWatcher || null);
  const [circulars, setCirculars] = useState([]);
  const [deadlines, setDeadlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadDashboardData() {
      setLoading(true);
      setError(null);
      try {
        const [s, c, d, w] = await Promise.all([
          fetchStats().catch(() => null),
          fetchCirculars().catch(() => []),
          fetchDeadlines().catch(() => []),
          isAdmin ? fetchWatcherStatus().catch(() => null) : Promise.resolve(null),
        ]);
        if (s) setStats(s);
        setCirculars(Array.isArray(c) ? c : []);
        setDeadlines(Array.isArray(d) ? d : []);
        if (w) setWatcherStatus(w);
      } catch (err) {
        console.error('Error loading dashboard data:', err);
        setError('Failed to load live regulatory data. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, [isAdmin]);

  const docTypeCounts = circulars.reduce((acc, c) => {
    const dt = c.doc_type || 'other';
    acc[dt] = (acc[dt] || 0) + 1;
    return acc;
  }, {});

  const totalActionsCount = stats?.total_actions ?? 0;
  const mustActionsCount = stats?.must_actions ?? 0;
  const dataStatus = stats?.data_status || 'standby';
  const isStale = dataStatus === 'stale';
  const statusLabel =
    dataStatus === 'live'
      ? 'Live Feed'
      : isStale
      ? isAdmin
        ? 'Feed Stale'
        : 'Snapshot'
      : stats
      ? 'Standby'
      : 'Loading';
  const statusDotClass =
    dataStatus === 'live'
      ? 'bg-emerald-400 animate-pulse'
      : isStale
      ? isAdmin
        ? 'bg-amber-400'
        : 'bg-[#94A3B8]'
      : 'bg-[#64748B]';
  const corpusUpdated = stats?.corpus_last_updated || stats?.data_last_checked;
  const watcherChecked = stats?.data_last_checked || watcherStatus?.last_checked_formatted;
  const lastCheckedText = stats
    ? dataStatus === 'live'
      ? `Watcher checked: ${watcherChecked}`
      : isAdmin
      ? `Watcher: ${watcherChecked} • Data updated: ${corpusUpdated}`
      : `Data updated: ${corpusUpdated}`
    : 'Checking feed status...';
  const statusTitle =
    isStale && !isAdmin && corpusUpdated
      ? `Auto-sync is currently paused (last watcher check: ${watcherChecked}). Showing indexed circulars updated ${corpusUpdated}.`
      : undefined;

  return (
    <div className="space-y-4 text-left">
      {/* Compact Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <div className="flex items-center gap-2">
            <span
              title={statusTitle}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#13141C] text-[#F3F4F6] border border-[#232533]"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusDotClass}`} />
              {statusLabel}
            </span>
            <span className="text-[11px] font-mono text-[#94A3B8]">
              {lastCheckedText}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F3F4F6] tracking-tight mt-1">
            Regulatory Intelligence Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/app/circulars?strength=MUST"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13141C] hover:bg-[#181924] text-[#CBD5E1] hover:text-[#F3F4F6] text-xs font-semibold border border-[#232533] transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C8BDF5]" />
            <span>Mandatory [MUST]</span>
          </Link>
          <Link
            to="/app/circulars"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] text-xs font-semibold transition-all shadow-xs"
          >
            <span>All Circulars</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* BENTO MODULAR GRID (MATCHING REFERENCE VIDEO ARCHITECTURE)            */}
      {/* Left/Center 8 cols (3 rows of 2 cards) + Right 4 cols (Tall Ask Panel) */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* LEFT + CENTER AREA (8 cols on xl) */}
        <div className="xl:col-span-8 flex flex-col gap-4">
          {/* Row 1: Priority Circular Deck + Directive Breakdown Donut */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <StaggerCard delay={80} className="md:col-span-6">
              <PriorityDeckWidget circulars={circulars} loading={loading} />
            </StaggerCard>

            <StaggerCard delay={40} className="md:col-span-6">
              <DirectiveRingWidget
                stats={stats}
                docTypeCounts={docTypeCounts}
                totalActionsCount={totalActionsCount}
              />
            </StaggerCard>
          </div>

          {/* Row 2: Regulatory Velocity Sparkline + Corpus Scope 2x2 Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <StaggerCard delay={160} className="md:col-span-6">
              <VelocityChartWidget
                circulars={circulars}
                mustActions={mustActionsCount}
              />
            </StaggerCard>

            <StaggerCard delay={240} className="md:col-span-6">
              <CorpusScopeWidget
                stats={stats}
                circulars={circulars}
                deadlines={deadlines}
              />
            </StaggerCard>
          </div>

          {/* Row 3: 35-Day Activity Matrix + Deadlines Queue Table */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <StaggerCard delay={320} className="md:col-span-5">
              <ActivityMatrixWidget circulars={circulars} />
            </StaggerCard>

            <StaggerCard delay={400} className="md:col-span-7">
              <ComplianceQueueWidget deadlines={deadlines} />
            </StaggerCard>
          </div>
        </div>

        {/* RIGHT TALL UTILITY COLUMN (4 cols on xl, spans full height) */}
        <StaggerCard delay={200} className="xl:col-span-4 h-full">
          <QuickAskWidget
            stats={stats}
            watcherStatus={watcherStatus}
            circulars={circulars}
          />
        </StaggerCard>
      </div>
    </div>
  );
}
