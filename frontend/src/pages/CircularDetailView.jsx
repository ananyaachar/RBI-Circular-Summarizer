import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Calendar,
  GitCompare,
  FileText,
  Copy,
  Check,
  Sparkles,
  ListChecks
} from 'lucide-react';
import { fetchCircular, fetchSummary } from '../services/api';

export default function CircularDetailView() {
  const { id } = useParams();
  const [circular, setCircular] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [directiveFilter, setDirectiveFilter] = useState('ALL');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setDirectiveFilter('ALL');
      try {
        const [c, s] = await Promise.all([
          fetchCircular(id).catch(() => null),
          fetchSummary(id).catch(() => null)
        ]);
        setCircular(c);
        setSummary(s);
      } catch (e) {
        console.error('Error loading circular detail', e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  function copyCitation() {
    if (!circular) return;
    const text = `Reserve Bank of India Circular: ${circular.title} (Ref: ${circular.ref || 'N/A'}, Date: ${circular.date})`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const actionsList = useMemo(() => summary?.actions || [], [summary]);

  const directiveCounts = useMemo(() => {
    return actionsList.reduce(
      (acc, act) => {
        const s = (act.source_wording || 'OTHER').toUpperCase();
        if (s === 'MUST') acc.MUST += 1;
        else if (s === 'SHOULD') acc.SHOULD += 1;
        else if (s === 'MAY') acc.MAY += 1;
        else acc.OTHER += 1;
        return acc;
      },
      { MUST: 0, SHOULD: 0, MAY: 0, OTHER: 0 }
    );
  }, [actionsList]);

  const filteredActions = useMemo(() => {
    if (directiveFilter === 'ALL') return actionsList;
    return actionsList.filter(
      (act) => (act.source_wording || '').toUpperCase() === directiveFilter
    );
  }, [actionsList, directiveFilter]);

  const keyHighlights = useMemo(() => {
    if (!summary) return [];
    if (Array.isArray(summary.evidence) && summary.evidence.length > 0) {
      return summary.evidence;
    }
    return [];
  }, [summary]);

  const affectedBanks = useMemo(() => {
    if (Array.isArray(summary?.bank_types) && summary.bank_types.length > 0) {
      return summary.bank_types;
    }
    return [];
  }, [summary]);

  if (loading) {
    return (
      <div className="bg-[#13141C] p-12 rounded-2xl border border-[#232533] text-center text-[#64748B] text-sm">
        Loading circular details and AI summary...
      </div>
    );
  }

  if (!circular) {
    return (
      <div className="bg-[#13141C] p-12 rounded-2xl border border-[#232533] text-center space-y-4">
        <h2 className="text-lg font-bold text-[#F3F4F6]">Circular Not Found</h2>
        <p className="text-xs text-[#828D9F]">The requested circular ID could not be loaded from the repository.</p>
        <Link to="/app/circulars" className="inline-flex items-center gap-2 text-xs font-bold text-[#C8BDF5]">
          <ArrowLeft className="w-4 h-4" /> Back to Explorer
        </Link>
      </div>
    );
  }

  const missingSet = new Set(summary?.evidence_missing || []);

  return (
    <div className="space-y-6 max-w-5xl mx-auto text-left">

      {/* Back button and quick actions */}
      <div className="flex items-center justify-between flex-wrap gap-3 text-xs">
        <Link
          to="/app/circulars"
          className="inline-flex items-center gap-1.5 font-bold text-[#94A3B8] hover:text-[#F3F4F6] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Circular Explorer</span>
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={copyCitation}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#232533] bg-[#13141C] text-[#CBD5E1] hover:bg-[#0F1015] font-medium transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#828D9F]" />}
            <span>{copied ? 'Citation Copied' : 'Copy Citation'}</span>
          </button>

          {(circular.pdf_url || summary?.pdf_url) && (
            <a
              href={circular.pdf_url || summary?.pdf_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium transition-colors"
              title="Open Official RBI PDF Document"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600" />
              <span>Official PDF</span>
              <ExternalLink className="w-3 h-3 text-rose-400" />
            </a>
          )}

          <a
            href={circular.link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors"
          >
            <span>Open RBI Source</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Main Header Card */}
      <div className="bg-[#13141C] p-6 sm:p-8 rounded-2xl border border-[#232533] shadow-2xs space-y-4">
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="px-2.5 py-0.5 rounded-md font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200">
            {circular.ref || summary?.ref || 'Ref: Pending Formal Code'}
          </span>
          <span className="px-2.5 py-0.5 rounded-md font-semibold text-[#CBD5E1] bg-[#181924] border border-[#232533] capitalize">
            {(summary?.doc_type || 'Regulatory Circular').replace(/_/g, ' ')}
          </span>
          <span className="text-[#828D9F] font-medium">
            Published: {summary?.issued_on || circular.date}
          </span>

          {summary?.posted_bridge && (
            <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Live on Cosmitude Bridge
            </span>
          )}
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold text-[#F3F4F6] tracking-tight leading-snug">
          {circular.title}
        </h1>

        <div className="pt-3 flex items-center flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#828D9F] border-t border-[#1E202B]">
          <span>Circular ID: <strong className="text-[#CBD5E1]">{circular.id}</strong></span>
          <span>•</span>
          <span>Text Length: <strong className="text-[#CBD5E1]">{(circular.chars || 0).toLocaleString()} chars</strong></span>
          {summary?.model && (
            <>
              <span>•</span>
              <span>AI Model: <strong className="text-[#C8BDF5] font-mono">{summary.model}</strong></span>
            </>
          )}
          {summary?.effective_date && summary.effective_date !== 'Not stated' && (
            <>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <Calendar className="w-3.5 h-3.5" /> Effective: {summary.effective_date}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Transparency Compliance Notice (Preserved from AI Summaries) */}
      <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/90 text-xs text-amber-900 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed font-medium">
          <strong>Compliance Notice:</strong> Auto-generated summary. Not legal advice. Always consult the original Reserve Bank of India circular above as the authoritative legal record.
        </p>
      </div>

      {/* Structured AI Regulatory Intelligence */}
      {summary ? (
        <div className="space-y-6">

          {/* 1. AI-Generated Summary & Key Highlights */}
          <div className="bg-[#13141C] p-6 rounded-2xl border border-[#232533] shadow-2xs space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-[#1E202B]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C8BDF5]">
                <Sparkles className="w-4 h-4 text-[#C8BDF5]" />
                <span>1. AI-Generated Summary &amp; Key Highlights</span>
              </div>
              {summary.summarized_at && (
                <span className="text-[11px] font-mono text-[#828D9F]">
                  Indexed {summary.summarized_at.split('T')[0]}
                </span>
              )}
            </div>

            {/* Executive Summary */}
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#828D9F] block">
                Executive Summary (What Changed)
              </span>
              <p className="text-[#F3F4F6] text-sm font-medium leading-relaxed bg-[#0F1015] p-4 rounded-xl border border-[#232533]/80">
                {summary.what_changed || 'Not stated in circular'}
              </p>
            </div>

            {/* Key Highlights */}
            {keyHighlights.length > 0 && (
              <div className="space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#828D9F] block">
                  Key Highlights &amp; Source Evidence ({keyHighlights.length})
                </span>
                <div className="space-y-2">
                  {keyHighlights.map((highlight, idx) => {
                    const isVerified = !missingSet.has(highlight);
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#0F1015] border border-[#232533]/80 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-[#C8BDF5]/15 text-[#C8BDF5] border border-[#C8BDF5]/30 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <p className="text-[#E2E4E9] leading-relaxed font-medium">
                            {highlight}
                          </p>
                        </div>
                        {isVerified && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 shrink-0 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Grounded</span>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Affected Entities & Applicability Scope */}
          <div className="bg-[#13141C] p-6 rounded-2xl border border-[#232533] shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C8BDF5] pb-3 border-b border-[#1E202B]">
              <Building2 className="w-4 h-4 text-[#C8BDF5]" />
              <span>2. Affected Entities &amp; Applicability Scope</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#0F1015] border border-[#232533]/80 space-y-2">
                <span className="font-bold uppercase tracking-wider text-[10px] text-[#828D9F] block">
                  Applies To
                </span>
                <p className="text-sm font-semibold text-[#F3F4F6] leading-relaxed">
                  {summary.who_it_applies_to || 'All Regulated Entities'}
                </p>
                {affectedBanks.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {affectedBanks.map((bank) => (
                      <span
                        key={bank}
                        className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#181924] text-[#C8BDF5] border border-[#C8BDF5]/30"
                      >
                        {bank}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-[#0F1015] border border-[#232533]/80">
                  <span className="font-bold uppercase tracking-wider text-[10px] text-[#828D9F] block mb-1">
                    Effective Date / Timeline
                  </span>
                  <span className="text-sm font-bold text-emerald-700">
                    {summary.effective_date || 'Not stated'}
                  </span>
                </div>

                {summary.amends && summary.amends !== 'Not stated' && (
                  <div className="p-4 rounded-xl bg-[#0F1015] border border-[#232533]/80">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-[#828D9F] block mb-1">
                      Amends or Supersedes
                    </span>
                    <span className="text-xs text-[#E2E4E9] leading-relaxed block">
                      {summary.amends}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 3. MUST / SHOULD / MAY Directives & Compliance Requirements */}
          <div className="bg-[#13141C] p-6 rounded-2xl border border-[#232533] shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1E202B]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C8BDF5]">
                <ListChecks className="w-4 h-4 text-[#C8BDF5]" />
                <span>3. Directives &amp; Compliance Requirements ({actionsList.length})</span>
              </div>
              <span className="text-[11px] text-[#828D9F]">
                Source-grounded normative classification
              </span>
            </div>

            {/* Interactive Directive Strength Summary & Filter Bar */}
            {actionsList.length > 0 && (
              <div className="flex items-center flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setDirectiveFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
                    directiveFilter === 'ALL'
                      ? 'bg-[#C8BDF5] text-[#0B0C0E] border-slate-900 shadow-2xs'
                      : 'bg-[#0F1015] text-[#CBD5E1] border-[#232533] hover:bg-[#181924]'
                  }`}
                >
                  All Requirements ({actionsList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDirectiveFilter('MUST')}
                  className={`px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
                    directiveFilter === 'MUST'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                      : 'bg-[#0F1015] text-rose-700 border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  [MUST] Mandatory ({directiveCounts.MUST})
                </button>
                <button
                  type="button"
                  onClick={() => setDirectiveFilter('SHOULD')}
                  className={`px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
                    directiveFilter === 'SHOULD'
                      ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                      : 'bg-[#0F1015] text-amber-700 border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  [SHOULD] Recommended ({directiveCounts.SHOULD})
                </button>
                <button
                  type="button"
                  onClick={() => setDirectiveFilter('MAY')}
                  className={`px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
                    directiveFilter === 'MAY'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-[#0F1015] text-blue-700 border-blue-200 hover:bg-blue-50'
                  }`}
                >
                  [MAY] Discretionary ({directiveCounts.MAY})
                </button>
              </div>
            )}

            <div className="space-y-3">
              {filteredActions.length > 0 ? (
                filteredActions.map((act, idx) => {
                  const strength = (act.source_wording || 'STATED').toUpperCase();
                  let badge = 'bg-[#181924] text-[#CBD5E1] border-[#232533]';
                  if (strength === 'MUST') badge = 'bg-rose-50 text-rose-700 border-rose-200';
                  else if (strength === 'SHOULD') badge = 'bg-amber-50 text-amber-700 border-amber-200';
                  else if (strength === 'MAY') badge = 'bg-blue-50 text-blue-700 border-blue-200';

                  return (
                    <div key={idx} className="p-4 rounded-xl bg-[#0F1015] border border-[#232533]/80 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shrink-0 mt-0.5 ${badge}`}>
                            [{strength}]
                          </span>
                          <span className="font-bold text-[#F3F4F6] text-sm leading-snug">
                            {act.requirement}
                          </span>
                        </div>
                        {act.quote_found !== false ? (
                          <span className="text-[10px] font-medium text-emerald-700 flex items-center gap-1 shrink-0 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Verified in Source
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-amber-700 shrink-0 mt-0.5">
                            Quote Unmatched
                          </span>
                        )}
                      </div>

                      {/* Verbatim Quote Box */}
                      {act.quote && (
                        <div className="p-3 rounded-lg bg-[#13141C] border-l-3 border-blue-600 text-[#CBD5E1] font-mono text-[11px] leading-relaxed shadow-2xs">
                          "{act.quote}"
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="p-6 text-center text-[#64748B] text-xs bg-[#0F1015] rounded-xl">
                  {actionsList.length === 0
                    ? 'No individual compliance directives enumerated in this announcement.'
                    : `No [${directiveFilter}] directives in this circular.`}
                </div>
              )}
            </div>
          </div>

          {/* 4. Multi-Bank Clause Differences (If Grouped) */}
          {summary.differences && summary.differences.length > 0 && (
            <div className="bg-[#13141C] p-6 rounded-2xl border border-[#232533] shadow-2xs space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 pb-2 border-b border-[#1E202B]">
                <GitCompare className="w-4 h-4 text-amber-600" />
                <span>4. Multi-Bank Clause Differences ({summary.differences.length})</span>
              </div>

              <div className="space-y-3">
                {summary.differences.map((diff, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-[#0F1015] border border-[#232533]/80 space-y-2.5 text-xs">
                    <div className="font-bold text-[#F3F4F6] text-sm">{diff.title}</div>

                    <div className="space-y-2">
                      {diff.only_in_base?.map((text, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 font-mono text-[11px]">
                          <strong>Only in Base (Commercial Banks):</strong> {text}
                        </div>
                      ))}
                      {diff.only_in_this?.map((text, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-mono text-[11px]">
                          <strong>Only in this bank type:</strong> {text}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      ) : (
        <div className="bg-[#13141C] p-8 rounded-2xl border border-[#232533] text-center text-[#828D9F] text-xs">
          No structured AI summary generated yet for this circular.
        </div>
      )}

      {/* Collapsible Raw Source Text */}
      <div className="bg-[#13141C] rounded-2xl border border-[#232533] shadow-2xs overflow-hidden">
        <details className="group p-5">
          <summary className="cursor-pointer font-bold text-[#F3F4F6] text-xs uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#828D9F]" />
              <span>Full Raw Circular Extract (Source Text)</span>
            </span>
            <span className="text-[#64748B] group-open:rotate-180 transition-transform">▼</span>
          </summary>
          {circular.truncated && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50/80 border border-amber-200/90 text-xs text-amber-900 flex items-center justify-between gap-3 flex-wrap">
              <span>
                Showing first <strong>25,000</strong> of <strong>{(circular.total_chars || circular.chars || 0).toLocaleString()}</strong> characters in preview.
              </span>
              {circular.link && (
                <a
                  href={circular.link}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold underline hover:opacity-80"
                >
                  Open full RBI original
                </a>
              )}
            </div>
          )}
          <pre className="mt-4 p-4 rounded-xl bg-slate-950 text-slate-200 text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-96 font-mono">
            {circular.text}
          </pre>
        </details>
      </div>

    </div>
  );
}
