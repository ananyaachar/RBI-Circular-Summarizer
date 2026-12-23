import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowUpDown, ArrowUpRight, Loader2, Bot } from 'lucide-react';
import { askRBIAssistant } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const SCOPE_OPTIONS = [
  { key: 'ALL', label: 'All Banks' },
  { key: 'SCB', label: 'Commercial' },
  { key: 'NBFC', label: 'NBFCs' },
  { key: 'PAY', label: 'Payments' },
];

const QUICK_PROMPTS = [
  'What are the latest Note Sorting Machine requirements?',
  'What is the revised daily minimum CRR maintenance?',
  'Summarize key KYC or Form A2 online submission updates',
];

/**
 * Tall right-column utility widget matching the "Exchange" panel in the reference video.
 * Lets users query Ask RBI live from the dashboard, pick entity scope, inspect cited answers,
 * and view real-time Watcher + Bridge telemetry.
 */
export default function QuickAskWidget({ stats, watcherStatus, circulars = [] }) {
  const { isAdmin } = useAuth() || {};
  const [query, setQuery] = useState(QUICK_PROMPTS[0]);
  const [scope, setScope] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [responseMode, setResponseMode] = useState(null);
  const [responseModel, setResponseModel] = useState(null);
  const [citations, setCitations] = useState([]);
  const [error, setError] = useState('');

  const latestSummaryPreview =
    circulars[0]?.summary_preview ||
    'Ask any question across indexed RBI circulars to receive grounded answers with official circular citations.';

  async function handleRunQuery(e) {
    if (e) e.preventDefault();
    if (!query.trim() || loading) return;

    setLoading(true);
    setError('');
    try {
      const scopedQuery =
        scope === 'ALL'
          ? query.trim()
          : `[Scope: ${SCOPE_OPTIONS.find((s) => s.key === scope)?.label}] ${query.trim()}`;
      const res = await askRBIAssistant(scopedQuery);
      setAnswer(res.answer || 'No response returned.');
      setResponseMode(res.response_mode || null);
      setResponseModel(res.response_model || null);
      setCitations(res.citations || []);
    } catch {
      setError('Unable to reach Ask RBI endpoint right now.');
    } finally {
      setLoading(false);
    }
  }

  function cyclePrompt() {
    const idx = QUICK_PROMPTS.indexOf(query);
    setQuery(QUICK_PROMPTS[(idx + 1) % QUICK_PROMPTS.length]);
  }

  return (
    <div className="bg-[#13141C] border border-[#232533] rounded-2xl p-5 sm:p-6 flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#C8BDF5]" />
          <h2 className="text-lg font-bold text-[#F3F4F6] tracking-tight">Quick Ask RBI</h2>
        </div>
        <Link
          to="/app/ask-rbi"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C8BDF5] hover:underline"
        >
          <span>Full chat</span>
          <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Stacked Query & Grounded Response Cards (matching Exchange stacked inputs) */}
      <form onSubmit={handleRunQuery} className="flex-1 flex flex-col justify-between gap-4">
        <div className="relative space-y-2.5">
          {/* Top Input Card */}
          <div className="rounded-xl bg-[#0B0C0E] border border-[#232533] p-3.5 text-left">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] text-[#94A3B8] font-medium">Compliance Query</span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                aria-label="Entity scope"
                className="text-[11px] font-semibold bg-[#181924] text-[#F3F4F6] border border-[#2D3042] rounded-lg px-2 py-1 focus:outline-none focus:border-[#C8BDF5] cursor-pointer"
              >
                {SCOPE_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask about deadlines, CRR, KYC, NBFC norms..."
              className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#F3F4F6] placeholder-[#64748B] resize-none focus:outline-none leading-relaxed"
            />
          </div>

          {/* Center Swap/Cycle Connector Button (matching swap circle in video) */}
          <div className="flex justify-center -my-5 relative z-10">
            <button
              type="button"
              onClick={cyclePrompt}
              title="Cycle suggested compliance question"
              className="w-9 h-9 rounded-full bg-[#181924] border border-[#2D3042] hover:border-[#C8BDF5] text-[#C8BDF5] flex items-center justify-center shadow-lg transition-all hover:rotate-180 duration-300 cursor-pointer"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom Grounded Output Card */}
          <div className="rounded-xl bg-[#0B0C0E] border border-[#232533] p-3.5 pt-4 text-left min-h-[146px] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#94A3B8]">
                <Sparkles className="w-3 h-3 text-[#C8BDF5]" />
                <span>
                  {answer
                    ? responseMode === 'extractive_fallback'
                      ? 'Extractive Answer'
                      : responseMode === 'no_match'
                      ? 'No Match'
                      : 'AI Answer'
                    : 'Latest Circular Preview'}
                </span>
              </span>
              <span
                className={`text-[10px] font-mono ${
                  responseMode === 'extractive_fallback' ? 'text-amber-400' : 'text-[#C8BDF5]'
                }`}
              >
                {answer
                  ? responseModel || (responseMode === 'extractive_fallback' ? 'Extractive Fallback' : 'Corpus Search')
                  : circulars[0]?.has_summary
                  ? 'Indexed Summary'
                  : 'Corpus'}
              </span>
            </div>

            {error ? (
              <p className="text-xs text-rose-400 my-auto">{error}</p>
            ) : (
              <p className="text-xs text-[#CBD5E1] leading-relaxed line-clamp-4 my-auto">
                {answer || latestSummaryPreview}
              </p>
            )}

            <div className="pt-2 mt-2 border-t border-[#1E202B] flex items-center justify-between text-[10px] text-[#64748B]">
              <span>
                {citations.length > 0
                  ? `${citations.length} verified citation(s)`
                  : 'Source-grounded output'}
              </span>
              <span className="text-[#C8BDF5] font-mono">
                {circulars[0]?.ref ? circulars[0].ref.split('/').slice(-2).join('/') : 'RBI'}
              </span>
            </div>
          </div>
        </div>

        {/* Telemetry Metadata Rows (matching Rate / Service fee / Total rows in video) */}
        <div className="space-y-2.5 py-2 border-t border-[#1E202B] text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">Circulars / Groups</span>
            <span className="font-semibold text-[#F3F4F6] font-mono">
              {stats ? `${stats.total_circulars} raw / ${stats.total_groups} groups` : '--'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">Actions / MUST</span>
            <span className="font-semibold text-[#F3F4F6] font-mono">
              {stats ? `${stats.total_actions} total / ${stats.must_actions} MUST` : '--'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">Feed Status</span>
            <span
              className={`font-semibold font-mono ${
                stats?.data_status === 'live'
                  ? 'text-emerald-400'
                  : stats?.data_status === 'stale'
                  ? isAdmin
                    ? 'text-amber-400'
                    : 'text-[#94A3B8]'
                  : 'text-[#94A3B8]'
              }`}
              title={
                stats?.data_status === 'stale' && !isAdmin
                  ? `Auto-sync is currently paused. Last updated: ${stats.data_last_checked}.`
                  : undefined
              }
            >
              {stats?.data_status === 'live'
                ? `${stats.poll_interval_seconds || 120}s • live`
                : stats?.data_status === 'stale'
                ? isAdmin
                  ? 'stale'
                  : 'paused'
                : stats
                ? 'standby'
                : 'loading...'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">Bridge Channel</span>
            <span className="font-semibold text-[#C8BDF5] font-mono">
              #RBICirculars ({stats ? stats.total_posted_bridge : '--'})
            </span>
          </div>
        </div>

        {/* Full-Width Glowing Primary CTA Button matching "Exchange" CTA in video */}
        <button
          type="submit"
          disabled={!query.trim() || loading}
          className="w-full py-3 rounded-xl bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] font-bold text-sm shadow-lg transition-all active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Querying Corpus...</span>
            </>
          ) : (
            <span>Ask RBI Assistant</span>
          )}
        </button>
      </form>
    </div>
  );
}
