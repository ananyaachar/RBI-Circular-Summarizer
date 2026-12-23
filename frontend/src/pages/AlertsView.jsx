import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  BookmarkCheck,
  AlertTriangle,
  Flame,
  Calendar,
  ExternalLink,
  ChevronRight,
  Filter,
  CheckCircle2,
  Trash2,
  Building2,
  ArrowRight,
  ShieldCheck,
  Share2
} from 'lucide-react';
import { fetchCirculars, fetchDeadlines } from '../services/api';

export default function AlertsView() {
  const [circulars, setCirculars] = useState([]);
  const [deadlines, setDeadlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('high_priority'); // 'high_priority' | 'saved' | 'deadlines'
  const [savedIds, setSavedIds] = useState([]);
  const [filterType, setFilterType] = useState('ALL');

  useEffect(() => {
    // Load bookmarks from localStorage
    try {
      const stored = localStorage.getItem('rbi_bookmarked_circulars');
      if (stored) {
        setSavedIds(JSON.parse(stored));
      }
    } catch (e) {
      console.warn('Could not read bookmarks:', e);
    }

    async function loadData() {
      try {
        setLoading(true);
        const [cList, dList] = await Promise.all([
          fetchCirculars().catch(() => []),
          fetchDeadlines().catch(() => [])
        ]);
        setCirculars(cList);
        setDeadlines(dList);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  function toggleBookmark(id) {
    let updated;
    if (savedIds.includes(id)) {
      updated = savedIds.filter(x => x !== id);
    } else {
      updated = [...savedIds, id];
    }
    setSavedIds(updated);
    try {
      localStorage.setItem('rbi_bookmarked_circulars', JSON.stringify(updated));
    } catch (e) {
      console.warn('Could not save bookmark:', e);
    }
  }

  // Filter high priority (MUST count > 0 or has deadlines)
  const highPriorityAlerts = circulars.filter(c => {
    const isMust = (c.must_count || 0) > 0;
    const isMaster = c.doc_type === 'master_direction';
    return isMust || isMaster;
  });

  const savedCirculars = circulars.filter(c => savedIds.includes(c.id));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 tracking-wider uppercase mb-1">
              <Bell className="w-4 h-4 text-amber-600" />
              <span>Real-Time Compliance Watch</span>
            </div>
            <h1 className="text-2xl font-bold text-[#F3F4F6] tracking-tight">
              Regulatory Alerts & Saved Directives
            </h1>
            <p className="text-sm text-[#828D9F] mt-1">
              Monitor critical statutory cutoffs, high-urgency mandates, and custom-bookmarked circulars for internal audit reporting.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Flame className="w-3.5 h-3.5 text-amber-600" />
              <span>{highPriorityAlerts.length} Mandatory Directives</span>
            </span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mt-6 pt-4 border-t border-[#1E202B] flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('high_priority')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 ${
                activeTab === 'high_priority'
                  ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold shadow-xs'
                  : 'bg-[#181924] text-[#94A3B8] hover:bg-slate-200 hover:text-[#F3F4F6]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>Mandatory & Urgent ({highPriorityAlerts.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('saved')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 ${
                activeTab === 'saved'
                  ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold shadow-xs'
                  : 'bg-[#181924] text-[#94A3B8] hover:bg-slate-200 hover:text-[#F3F4F6]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5 text-teal-400" />
              <span>Saved for Audit ({savedCirculars.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('deadlines')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 ${
                activeTab === 'deadlines'
                  ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold shadow-xs'
                  : 'bg-[#181924] text-[#94A3B8] hover:bg-slate-200 hover:text-[#F3F4F6]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-blue-400" />
              <span>Statutory Cutoffs ({deadlines.length})</span>
            </button>
          </div>

          <div className="text-xs text-[#64748B]">
            Auto-synced with Cosmitude Bridge forum
          </div>
        </div>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="bg-[#13141C] border border-[#232533] rounded-xl p-12 text-center text-[#828D9F] text-sm">
          <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          Loading regulatory alerts...
        </div>
      ) : (
        <div className="space-y-3">
          {/* TAB 1: High Priority Directives */}
          {activeTab === 'high_priority' && (
            <>
              {highPriorityAlerts.length === 0 ? (
                <div className="bg-[#13141C] border border-[#232533] rounded-xl p-12 text-center text-[#828D9F]">
                  No active urgent alerts at this moment.
                </div>
              ) : (
                highPriorityAlerts.map(c => {
                  const isBookmarked = savedIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      className="bg-[#13141C] border border-[#232533] rounded-xl p-5 hover:border-[#2D3042] transition-all shadow-2xs hover:shadow-xs"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                              <Flame className="w-3 h-3 text-amber-600" />
                              {c.must_count || 1} MUST Requirement{(c.must_count > 1) ? 's' : ''}
                            </span>
                            <span className="text-xs font-mono text-[#828D9F] font-medium">
                              {c.ref || `ID: ${c.id}`}
                            </span>
                            <span className="text-xs text-[#64748B]">•</span>
                            <span className="text-xs text-[#828D9F]">
                              Issued: {c.date || c.issued_on || 'Recent'}
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-[#F3F4F6] leading-snug">
                            <Link to={`/app/circulars/${c.id}`} className="hover:text-[#C8BDF5] transition-colors">
                              {c.title}
                            </Link>
                          </h3>

                          <p className="text-sm text-[#94A3B8] line-clamp-2 leading-relaxed">
                            {c.summary_preview || c.what_changed || 'Mandatory instructions issued by the Reserve Bank of India with strict compliance obligations.'}
                          </p>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-xs font-medium text-[#828D9F]">Applies to:</span>
                            {Array.isArray(c.banks) && c.banks.length > 0 ? (
                              c.banks.map((b, i) => (
                                <span key={i} className="px-2 py-0.5 rounded text-[10px] bg-[#181924] text-[#CBD5E1] font-medium">
                                  {b}
                                </span>
                              ))
                            ) : c.applies_to ? (
                              <span className="px-2 py-0.5 rounded text-[10px] bg-[#181924] text-[#CBD5E1] font-medium line-clamp-1">
                                {c.applies_to}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] bg-[#181924] text-[#CBD5E1] font-medium">
                                All Regulated Financial Entities
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 border-t sm:border-t-0 pt-3 sm:pt-0 border-[#1E202B]">
                          <button
                            onClick={() => toggleBookmark(c.id)}
                            className={`p-2 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 ${
                              isBookmarked
                                ? 'bg-teal-50 border-teal-300 text-teal-700 font-semibold'
                                : 'bg-[#13141C] border-[#232533] text-[#94A3B8] hover:bg-[#0F1015] hover:text-[#F3F4F6]'
                            }`}
                            title={isBookmarked ? 'Remove from saved' : 'Save for audit'}
                          >
                            {isBookmarked ? (
                              <>
                                <BookmarkCheck className="w-4 h-4 text-[#C8BDF5]" />
                                <span className="hidden sm:inline">Bookmarked</span>
                              </>
                            ) : (
                              <>
                                <Bookmark className="w-4 h-4 text-[#64748B]" />
                                <span className="hidden sm:inline">Save</span>
                              </>
                            )}
                          </button>

                          <Link
                            to={`/app/circulars/${c.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8BDF5] text-[#0B0C0E] font-semibold text-xs font-semibold hover:bg-slate-800 transition-colors shadow-2xs"
                          >
                            <span>Inspect Mandates</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {/* TAB 2: Saved / Bookmarked */}
          {activeTab === 'saved' && (
            <>
              {savedCirculars.length === 0 ? (
                <div className="bg-[#13141C] border border-[#232533] rounded-xl p-12 text-center text-[#828D9F]">
                  <Bookmark className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold text-[#CBD5E1]">No saved circulars yet.</p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Click the "Save" bookmark icon on any circular to store it here for your internal compliance reviews.
                  </p>
                </div>
              ) : (
                savedCirculars.map(c => (
                  <div
                    key={c.id}
                    className="bg-[#13141C] border border-[#232533] rounded-xl p-5 hover:border-[#2D3042] transition-all shadow-2xs"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-[#828D9F] font-medium">
                            {c.ref || `ID: ${c.id}`}
                          </span>
                          <span className="text-xs text-[#64748B]">•</span>
                          <span className="text-xs text-[#828D9F]">
                            Effective: {c.effective_date || 'Immediate'}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#F3F4F6]">
                          <Link to={`/app/circulars/${c.id}`} className="hover:text-[#C8BDF5] transition-colors">
                            {c.title}
                          </Link>
                        </h3>
                        <p className="text-sm text-[#94A3B8] line-clamp-2">
                          {c.summary_preview || c.what_changed || 'No summary text available.'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleBookmark(c.id)}
                          className="p-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-medium transition-colors"
                          title="Remove bookmark"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <Link
                          to={`/app/circulars/${c.id}`}
                          className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition-colors"
                        >
                          View Circular
                        </Link>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {/* TAB 3: Deadlines */}
          {activeTab === 'deadlines' && (
            <>
              {deadlines.length === 0 ? (
                <div className="bg-[#13141C] border border-[#232533] rounded-xl p-12 text-center text-[#828D9F]">
                  No upcoming deadlines detected in active circulars.
                </div>
              ) : (
                <div className="bg-[#13141C] border border-[#232533] rounded-xl overflow-hidden shadow-xs">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0F1015] border-b border-[#232533] text-[#94A3B8] font-semibold uppercase tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Effective / Statutory Date</th>
                        <th className="py-3 px-4">Circular Subject</th>
                        <th className="py-3 px-4">Ref Number</th>
                        <th className="py-3 px-4">Urgency</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[#CBD5E1]">
                      {deadlines.map((d, idx) => (
                        <tr key={idx} className="hover:bg-[#0F1015]/70 transition-colors">
                          <td className="py-3 px-4 font-bold text-[#F3F4F6] whitespace-nowrap">
                            <span className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[#C8BDF5]" />
                              {d.date_string || d.effective_date || 'Not stated'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-[#E2E4E9] max-w-md truncate">
                            {d.title}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#828D9F] whitespace-nowrap">
                            {d.ref}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              {d.urgency || 'Statutory'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <Link
                              to={`/app/circulars/${d.id}`}
                              className="text-[#C8BDF5] hover:text-teal-700 font-semibold inline-flex items-center gap-1"
                            >
                              <span>Details</span>
                              <ChevronRight className="w-3 h-3" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
