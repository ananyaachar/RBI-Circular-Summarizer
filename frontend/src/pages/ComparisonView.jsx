import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  GitCompare,
  Building2,
  Filter,
  Search,
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  CheckCircle2,
  HelpCircle,
  FileText,
  Layers,
  ArrowRight,
  Share2,
  Copy,
  Check
} from 'lucide-react';
import { fetchDifferences, fetchCirculars } from '../services/api';

export default function ComparisonView() {
  const [diffs, setDiffs] = useState([]);
  const [circulars, setCirculars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBankType, setSelectedBankType] = useState('ALL');
  const [selectedDiffId, setSelectedDiffId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const bankTypeFilters = [
    { key: 'ALL', label: 'All Institutions' },
    { key: 'COMMERCIAL', label: 'Commercial Banks' },
    { key: 'SFB', label: 'Small Finance Banks' },
    { key: 'NBFC', label: 'NBFCs' },
    { key: 'COOP', label: 'Co-operative Banks' },
    { key: 'PAYMENTS', label: 'Payments Banks' }
  ];

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [dList, cList] = await Promise.all([
          fetchDifferences().catch(() => []),
          fetchCirculars().catch(() => [])
        ]);
        setDiffs(dList);
        setCirculars(cList);
        if (dList.length > 0) {
          setSelectedDiffId(dList[0].id);
        } else if (cList.length > 0) {
          setSelectedDiffId(cList[0].id);
        }
      } catch (err) {
        console.error(err);
        setError('Failed to load multi-bank differences.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Filter diffs based on search and selected bank type
  const filteredDiffs = diffs.filter(d => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q ||
      d.title?.toLowerCase().includes(q) ||
      d.ref?.toLowerCase().includes(q) ||
      d.what_changed?.toLowerCase().includes(q);

    const matchesBank = selectedBankType === 'ALL' ||
      (d.bank_types && d.bank_types.some(b => b.toUpperCase().includes(selectedBankType)));

    return matchesSearch && matchesBank;
  });

  const activeDiff = diffs.find(d => d.id === selectedDiffId) ||
    circulars.find(c => c.id === selectedDiffId) ||
    filteredDiffs[0];

  function copyDiffMarkdown(diff) {
    if (!diff) return;
    const text = `### Multi-Bank Regulatory Comparison: ${diff.title} (${diff.ref})
Source: ${diff.link || 'RBI'}
Applicable Entities: ${diff.bank_types?.join(', ') || 'All Regulated Entities'}

Key Differences & Requirements:
${diff.differences?.map((df, i) => `${i + 1}. ${typeof df === 'string' ? df : JSON.stringify(df)}`).join('\n') || diff.what_changed || 'Standard harmonised requirements across all regulated banks.'}
`;
    navigator.clipboard.writeText(text);
    setCopiedId(diff.id);
    setTimeout(() => setCopiedId(null), 2500);
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 tracking-wider uppercase mb-1">
              <GitCompare className="w-4 h-4" />
              <span>Clause Variance & Institution Impact</span>
            </div>
            <h1 className="text-2xl font-bold text-[#F3F4F6] tracking-tight">
              Multi-Bank Circular Comparison
            </h1>
            <p className="text-sm text-[#828D9F] mt-1">
              Detect diverging requirements, selective carve-outs, and differential compliance timelines across Commercial Banks, SFBs, and NBFCs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#181924] text-[#CBD5E1] border border-[#232533]">
              <Layers className="w-3.5 h-3.5 text-[#828D9F]" />
              <span>{diffs.length} Multi-Entity Directives</span>
            </span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-6 pt-5 border-t border-[#1E202B] flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search circulars by subject, reference or keywords..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#0F1015] border border-[#232533] rounded-lg text-sm text-[#E2E4E9] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 transition-colors"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {bankTypeFilters.map(filter => (
              <button
                key={filter.key}
                onClick={() => setSelectedBankType(filter.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedBankType === filter.key
                    ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold shadow-xs'
                    : 'bg-[#181924] text-[#94A3B8] hover:bg-slate-200 hover:text-[#F3F4F6]'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Grid: Left selector, Right detailed comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Directives with differences */}
        <div className="lg:col-span-4 space-y-3">
          <div className="text-xs font-semibold text-[#828D9F] uppercase tracking-wider px-1">
            Directives with Entity Variations ({filteredDiffs.length})
          </div>

          {loading ? (
            <div className="bg-[#13141C] border border-[#232533] rounded-xl p-8 text-center text-[#828D9F] text-sm">
              <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading comparison data...
            </div>
          ) : filteredDiffs.length === 0 ? (
            <div className="bg-[#13141C] border border-[#232533] rounded-xl p-6 text-center text-[#828D9F] text-sm">
              <p>No circular differences found matching current filters.</p>
              <button
                onClick={() => { setSearchQuery(''); setSelectedBankType('ALL'); }}
                className="mt-2 text-xs font-medium text-[#C8BDF5] hover:text-teal-700"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-[700px] overflow-y-auto pr-1">
              {filteredDiffs.map(item => {
                const isSelected = item.id === (activeDiff?.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedDiffId(item.id)}
                    className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-teal-50/50 border-teal-500 shadow-xs ring-1 ring-teal-500/30'
                        : 'bg-[#13141C] border-[#232533] hover:border-[#2D3042] hover:bg-[#0F1015]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#828D9F] font-medium truncate">
                        {item.ref || `ID: ${item.id}`}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-100 text-teal-800">
                        {item.differences?.length || 1} Variations
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#F3F4F6] mt-1 line-clamp-2 leading-snug">
                      {item.title}
                    </h3>
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {item.bank_types && item.bank_types.length > 0 ? (
                        item.bank_types.slice(0, 3).map((bt, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 rounded text-[10px] bg-[#181924] text-[#94A3B8] font-medium"
                          >
                            {bt}
                          </span>
                        ))
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#181924] text-[#94A3B8] font-medium">
                          All Regulated Banks
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Comparative Analysis Card */}
        <div className="lg:col-span-8">
          {activeDiff ? (
            <div className="bg-[#13141C] border border-[#232533] rounded-xl shadow-xs overflow-hidden">
              {/* Header */}
              <div className="p-6 border-b border-[#232533] bg-[#0F1015]/50">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-xs font-mono font-medium text-[#828D9F] bg-[#13141C] px-2 py-0.5 rounded border border-[#232533]">
                        {activeDiff.ref || `ID: ${activeDiff.id}`}
                      </span>
                      <span className="text-xs text-[#64748B]">•</span>
                      <span className="text-xs text-[#828D9F]">
                        Issued: {activeDiff.issued_on || 'Refer to Circular'}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-[#F3F4F6]">
                      {activeDiff.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => copyDiffMarkdown(activeDiff)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#232533] bg-[#13141C] text-xs font-medium text-[#CBD5E1] hover:bg-[#0F1015] hover:text-[#F3F4F6] transition-colors shadow-2xs"
                    >
                      {copiedId === activeDiff.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700 font-semibold">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#828D9F]" />
                          <span>Copy Analysis</span>
                        </>
                      )}
                    </button>
                    {activeDiff.link && (
                      <a
                        href={activeDiff.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181924] text-xs font-medium text-white hover:bg-slate-800 transition-colors shadow-2xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>RBI Original</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Scope & Applicability row */}
                <div className="mt-4 pt-3 border-t border-[#232533]/80 flex flex-wrap gap-2 items-center">
                  <span className="text-xs font-semibold text-[#CBD5E1] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#64748B]" />
                    Applicable Institutions:
                  </span>
                  {activeDiff.bank_types && activeDiff.bank_types.length > 0 ? (
                    activeDiff.bank_types.map((bt, i) => (
                      <span key={i} className="px-2 py-0.5 rounded text-xs bg-[#13141C] text-[#CBD5E1] border border-[#232533] font-medium">
                        {bt}
                      </span>
                    ))
                  ) : (
                    <span className="px-2 py-0.5 rounded text-xs bg-[#13141C] text-[#CBD5E1] border border-[#232533] font-medium">
                      Scheduled Commercial Banks, SFBs, Payments Banks & NBFCs
                    </span>
                  )}
                </div>
              </div>

              {/* Body: Regulatory Changes & Variations */}
              <div className="p-6 space-y-6">
                {/* Executive Summary */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#828D9F] mb-2">
                    Core Regulatory Directive
                  </h3>
                  <div className="p-4 rounded-lg bg-[#0F1015] border border-[#232533] text-sm text-[#E2E4E9] leading-relaxed">
                    {activeDiff.what_changed || 'Consolidated guidelines issued by the Reserve Bank of India covering institutional requirements and standard procedures.'}
                  </div>
                </div>

                {/* Differences breakdown */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#828D9F]">
                      Entity-Specific Variations & Exceptions
                    </h3>
                    <span className="text-xs text-[#64748B]">
                      Extracted via Gemini Regulatory Analyzer
                    </span>
                  </div>

                  {activeDiff.differences && activeDiff.differences.length > 0 ? (
                    <div className="space-y-3">
                      {activeDiff.differences.map((diffItem, idx) => (
                        <div
                          key={idx}
                          className="p-4 rounded-lg border border-amber-200/70 bg-amber-50/30 flex items-start gap-3"
                        >
                          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <span className="text-xs font-bold text-amber-900 tracking-wide">
                              Clause Variation #{idx + 1}
                            </span>
                            <p className="text-sm text-[#E2E4E9] leading-relaxed">
                              {typeof diffItem === 'string' ? diffItem : (diffItem.description || JSON.stringify(diffItem))}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-5 rounded-lg border border-emerald-200/70 bg-emerald-50/30 flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold text-emerald-900 tracking-wide">
                          Harmonised Requirements Across Entities
                        </div>
                        <p className="text-sm text-[#CBD5E1] mt-1">
                          No distinct carve-outs or divergent thresholds were detected between banking classes. The directives apply uniformly to all designated institutions in scope.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Institution Impact Matrix */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#828D9F] mb-3">
                    Institutional Impact Matrix
                  </h3>
                  <div className="overflow-x-auto border border-[#232533] rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0F1015] border-b border-[#232533] text-[#94A3B8] font-semibold uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-4">Entity Category</th>
                          <th className="py-2.5 px-4">Applicability Status</th>
                          <th className="py-2.5 px-4">Action Expected</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-[#CBD5E1]">
                        <tr>
                          <td className="py-3 px-4 font-semibold text-[#F3F4F6]">Commercial Banks (Public/Private)</td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Direct Applicability
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#94A3B8]">Immediate operational alignment and board review</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-semibold text-[#F3F4F6]">Small Finance Banks (SFBs)</td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                              Applicable
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#94A3B8]">Standard compliance; check capital / asset thresholds</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-semibold text-[#F3F4F6]">Payments Banks</td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#181924] text-[#CBD5E1] border border-[#232533]">
                              Scope-Dependent
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#94A3B8]">Applicable to transactions and IT governance rules</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-semibold text-[#F3F4F6]">Non-Banking Financial Companies (NBFCs)</td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              Scale-Based Regulation
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#94A3B8]">Applies based on NBFC Layer (Base, Middle, Upper, Top)</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Footer link to circular detail */}
                <div className="pt-4 border-t border-[#1E202B] flex items-center justify-between">
                  <span className="text-xs text-[#828D9F]">
                    Need the full clause-by-clause breakdown and verbatim quotes?
                  </span>
                  <Link
                    to={`/app/circulars/${activeDiff.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8BDF5] hover:text-teal-700 group"
                  >
                    <span>Open Full Circular View</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#13141C] border border-[#232533] rounded-xl p-12 text-center text-[#828D9F]">
              Select a circular from the left to view multi-bank clause comparison.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
