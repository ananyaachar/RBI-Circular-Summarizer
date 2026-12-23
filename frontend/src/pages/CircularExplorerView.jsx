import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  CheckCircle2,
  ChevronRight,
  GitCompare,
  LayoutGrid,
  List,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  Building2,
  Calendar
} from 'lucide-react';
import { fetchCirculars } from '../services/api';

export default function CircularExplorerView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [circulars, setCirculars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBank, setSelectedBank] = useState('');
  const [selectedDocType, setSelectedDocType] = useState('');
  const [strengthFilter, setStrengthFilter] = useState(() => {
    const initial = (searchParams.get('strength') || '').toUpperCase();
    return ['MUST', 'SHOULD', 'MAY'].includes(initial) ? initial : '';
  });
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const data = await fetchCirculars();
        setCirculars(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Failed to load circulars', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function updateStrength(next) {
    setStrengthFilter(next);
    if (next) {
      setSearchParams({ strength: next }, { replace: true });
    } else if (searchParams.has('strength')) {
      setSearchParams({}, { replace: true });
    }
  }

  const bankTypes = useMemo(() => {
    const defaults = [
      'All Banks',
      'Commercial Banks',
      'Small Finance Banks',
      'Payments Banks',
      'Urban Co-operative Banks',
      'Regional Rural Banks',
      'Local Area Banks',
      'Primary Dealers'
    ];
    const discovered = new Set(defaults);
    circulars.forEach((c) => {
      if (Array.isArray(c.banks)) {
        c.banks.forEach((b) => b && discovered.add(b));
      }
    });
    return ['All Banks', ...Array.from(discovered).filter((b) => b !== 'All Banks')];
  }, [circulars]);

  const filtered = circulars.filter((c) => {
    const q = searchQuery.toLowerCase().trim();
    const matchQ =
      !q ||
      (c.title && c.title.toLowerCase().includes(q)) ||
      (c.ref && c.ref.toLowerCase().includes(q)) ||
      (c.summary_preview && c.summary_preview.toLowerCase().includes(q)) ||
      (c.applies_to && c.applies_to.toLowerCase().includes(q));

    const matchBank =
      !selectedBank ||
      selectedBank === 'All Banks' ||
      (c.banks && c.banks.includes(selectedBank)) ||
      (c.applies_to && c.applies_to.includes(selectedBank)) ||
      (c.title && c.title.includes(selectedBank));

    const matchDoc =
      !selectedDocType ||
      c.doc_type === selectedDocType ||
      (selectedDocType === 'new_direction' && c.doc_type?.includes('direction'));

    const matchStrength =
      !strengthFilter ||
      (strengthFilter === 'MUST' && c.must_count > 0) ||
      (strengthFilter === 'SHOULD' && c.should_count > 0) ||
      (strengthFilter === 'MAY' && c.may_count > 0);

    return matchQ && matchBank && matchDoc && matchStrength;
  });

  const totals = useMemo(() => {
    return circulars.reduce(
      (acc, c) => {
        if (c.has_summary) acc.summarized += 1;
        acc.must += Number(c.must_count) || 0;
        acc.should += Number(c.should_count) || 0;
        acc.may += Number(c.may_count) || 0;
        return acc;
      },
      { summarized: 0, must: 0, should: 0, may: 0 }
    );
  }, [circulars]);

  return (
    <div className="space-y-6">

      {/* Page Header */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#F3F4F6] tracking-tight">
              Circular Explorer &amp; AI Summaries
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8]">
              Search, filter, and inspect Reserve Bank of India circulars, AI-generated regulatory briefs, and directive classifications.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#C8BDF5]" />
              <span>{totals.summarized}/{circulars.length || 0} AI Briefs Verified</span>
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 p-1 bg-[#13141C] border border-[#232533] rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold shadow-2xs'
                    : 'text-[#94A3B8] hover:text-[#F3F4F6]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold shadow-2xs'
                    : 'text-[#94A3B8] hover:text-[#F3F4F6]'
                }`}
              >
                <List className="w-4 h-4" />
                <span className="hidden sm:inline">Table</span>
              </button>
            </div>
          </div>
        </div>

        {/* Preserved AI Summary Compliance Notice */}
        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/90 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed font-medium">
            <strong>Compliance Notice:</strong> AI-generated regulatory summaries and extracted requirements are grounded with source quotes for quick analysis, not legal advice. Always consult the original Reserve Bank of India circular as the authoritative record.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#13141C] p-5 rounded-2xl border border-[#232533] shadow-2xs space-y-4">

        {/* Top Search & Document Type row */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search circulars, summaries, entities, or reference (RBI/2026-27)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#232533] text-xs sm:text-sm text-[#F3F4F6] placeholder-slate-400 focus:outline-none focus:border-[#C8BDF5] bg-[#0F1015]/50"
            />
          </div>

          <select
            value={selectedDocType}
            onChange={(e) => setSelectedDocType(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-[#232533] text-xs sm:text-sm text-[#CBD5E1] bg-[#0F1015]/50 focus:outline-none focus:border-[#C8BDF5]"
          >
            <option value="">All Document Types</option>
            <option value="amendment">Amendments</option>
            <option value="new_direction">New Directions / Master Directions</option>
            <option value="master_circular">Master Circulars</option>
            <option value="withdrawal">Withdrawals</option>
            <option value="other">Policy Rate / General</option>
          </select>
        </div>

        {/* Directive Strength Filter Pills (Merged from AI Summaries) */}
        <div className="flex items-center flex-wrap gap-2 text-xs">
          <span className="font-bold text-[#828D9F] uppercase tracking-wider text-[10px] mr-1">
            Directive Strength:
          </span>
          <button
            type="button"
            onClick={() => updateStrength('')}
            className={`px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
              strengthFilter === ''
                ? 'bg-[#C8BDF5] text-[#0B0C0E] border-slate-900 shadow-2xs'
                : 'bg-[#13141C] text-[#CBD5E1] border-[#232533] hover:bg-[#0F1015]'
            }`}
          >
            All ({circulars.length})
          </button>
          <button
            type="button"
            onClick={() => updateStrength(strengthFilter === 'MUST' ? '' : 'MUST')}
            className={`px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
              strengthFilter === 'MUST'
                ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                : 'bg-[#13141C] text-rose-700 border-rose-200 hover:bg-rose-50'
            }`}
          >
            [MUST] Mandatory ({totals.must})
          </button>
          <button
            type="button"
            onClick={() => updateStrength(strengthFilter === 'SHOULD' ? '' : 'SHOULD')}
            className={`px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
              strengthFilter === 'SHOULD'
                ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                : 'bg-[#13141C] text-amber-700 border-amber-200 hover:bg-amber-50'
            }`}
          >
            [SHOULD] Recommended ({totals.should})
          </button>
          <button
            type="button"
            onClick={() => updateStrength(strengthFilter === 'MAY' ? '' : 'MAY')}
            className={`px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
              strengthFilter === 'MAY'
                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                : 'bg-[#13141C] text-blue-700 border-blue-200 hover:bg-blue-50'
            }`}
          >
            [MAY] Discretionary ({totals.may})
          </button>
        </div>

        {/* Bank Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="font-bold text-[#828D9F] uppercase tracking-wider text-[10px] whitespace-nowrap mr-1">
            Bank Type:
          </span>
          {bankTypes.map((bank) => (
            <button
              type="button"
              key={bank}
              onClick={() => setSelectedBank(bank === 'All Banks' ? '' : bank)}
              className={`px-3 py-1.5 rounded-lg border font-semibold whitespace-nowrap transition-all cursor-pointer ${
                (selectedBank === '' && bank === 'All Banks') || selectedBank === bank
                  ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold border-slate-900 shadow-2xs'
                  : 'bg-[#13141C] text-[#94A3B8] border-[#232533] hover:bg-[#0F1015] hover:text-[#F3F4F6]'
              }`}
            >
              {bank}
            </button>
          ))}
        </div>

      </div>

      {/* Result Count and Quick Stat */}
      <div className="flex items-center justify-between text-xs text-[#94A3B8] px-1">
        <div>
          Showing <strong className="text-[#F3F4F6]">{filtered.length}</strong> circular groups with AI briefs
        </div>
        <div className="flex items-center gap-2">
          <span>Source: Official RBI Feed (rbi.org.in)</span>
        </div>
      </div>

      {/* Circulars List Rendering */}
      {loading ? (
        <div className="bg-[#13141C] p-12 rounded-2xl border border-[#232533] text-center text-[#64748B] text-sm">
          Loading circular repository and AI summaries...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#13141C] p-12 rounded-2xl border border-[#232533] text-center space-y-2">
          <div className="font-bold text-[#F3F4F6] text-base">No circulars match your active filters</div>
          <p className="text-xs text-[#828D9F]">Try clearing the search query, directive filter, or selecting "All Banks".</p>
        </div>
      ) : viewMode === 'cards' ? (

        /* CARD GRID VIEW (Enriched with AI Summary, Entities, & Directive Badges) */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => (
            <Link
              key={c.id}
              to={`/app/circulars/${c.id}`}
              className="bg-[#13141C] p-5 rounded-2xl border border-[#232533] hover:border-[#C8BDF5]/50 hover:shadow-xs transition-all flex flex-col justify-between group space-y-3.5 text-left"
            >
              <div className="space-y-3">
                {/* Metadata header */}
                <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200">
                      {c.ref || 'Ref Pending'}
                    </span>
                    <span className="px-2 py-0.5 rounded font-semibold text-[#CBD5E1] bg-[#181924] border border-[#232533] capitalize">
                      {(c.doc_type || 'circular').replace(/_/g, ' ')}
                    </span>
                  </div>
                  <span className="text-[#94A3B8] font-medium">{c.date}</span>
                </div>

                {/* Title */}
                <h3 className="text-base font-bold text-[#F3F4F6] group-hover:text-[#C8BDF5] transition-colors leading-snug">
                  {c.title}
                </h3>

                {/* Merged AI Summary Preview + Affected Entities Block */}
                <div className="p-3.5 rounded-xl bg-[#0F1015] border border-[#232533]/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#C8BDF5] text-[10px]">
                      <Sparkles className="w-3 h-3" />
                      <span>AI Summary</span>
                    </span>
                    {c.effective_date && c.effective_date !== 'Not stated' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <Calendar className="w-3 h-3" />
                        <span>Effective: {c.effective_date}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-[#E2E4E9] line-clamp-3 leading-relaxed">
                    {c.summary_preview || 'Click to view full AI extraction and compliance breakdown.'}
                  </p>
                  {c.applies_to && (
                    <div className="pt-2 border-t border-[#232533]/60 text-[11px] text-[#94A3B8] flex items-start gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#828D9F] shrink-0 mt-0.5" />
                      <span className="line-clamp-1">
                        <strong className="text-[#CBD5E1]">Entities:</strong> {c.applies_to}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Directive Badges & Detail CTA Footer */}
              <div className="pt-3 border-t border-[#1E202B] flex items-center justify-between flex-wrap gap-2 text-xs">
                <div className="flex items-center flex-wrap gap-1.5">
                  {c.must_count > 0 && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                      {c.must_count} MUST
                    </span>
                  )}
                  {c.should_count > 0 && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      {c.should_count} SHOULD
                    </span>
                  )}
                  {c.may_count > 0 && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {c.may_count} MAY
                    </span>
                  )}
                  {c.has_differences && (
                    <span className="font-medium text-amber-700 flex items-center gap-1 ml-1">
                      <GitCompare className="w-3.5 h-3.5 text-amber-600" />
                      Diffs
                    </span>
                  )}
                </div>

                <span className="font-semibold text-[#C8BDF5] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform ml-auto">
                  <span>Full Brief</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>

      ) : (

        /* TABLE VIEW */
        <div className="bg-[#13141C] rounded-2xl border border-[#232533] shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#0F1015] border-b border-[#232533] text-[#94A3B8] uppercase tracking-wider text-[10px] font-bold">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Circular Title &amp; Summary</th>
                  <th className="py-3 px-4">Doc Type</th>
                  <th className="py-3 px-4">Directives (MUST / SHOULD / MAY)</th>
                  <th className="py-3 px-4">Bridge</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#0F1015]/70 transition-colors">
                    <td className="py-3 px-4 text-[#94A3B8] whitespace-nowrap">{c.date}</td>
                    <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">{c.ref || 'No Ref'}</td>
                    <td className="py-3 px-4 text-[#F3F4F6] max-w-md">
                      <Link to={`/app/circulars/${c.id}`} className="font-bold hover:text-[#C8BDF5] transition-colors block truncate">
                        {c.title}
                      </Link>
                      {c.summary_preview && (
                        <span className="text-[11px] text-[#94A3B8] font-normal block truncate mt-0.5">
                          {c.summary_preview}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#181924] text-[#CBD5E1] border border-[#232533] capitalize">
                        {(c.doc_type || 'circular').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {c.must_count > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200">
                            {c.must_count}M
                          </span>
                        )}
                        {c.should_count > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200">
                            {c.should_count}S
                          </span>
                        )}
                        {c.may_count > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200">
                            {c.may_count}Y
                          </span>
                        )}
                        {!c.must_count && !c.should_count && !c.may_count && (
                          <span className="text-[#64748B]">0</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {c.is_posted_bridge ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Synced
                        </span>
                      ) : (
                        <span className="text-[#64748B]">Pending</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Link
                        to={`/app/circulars/${c.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#C8BDF5] hover:text-blue-800"
                      >
                        <span>View</span>
                        <ChevronRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      )}

    </div>
  );
}
