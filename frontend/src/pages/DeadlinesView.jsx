import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Download,
  Filter,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Building2
} from 'lucide-react';
import { fetchDeadlines } from '../services/api';

export default function DeadlinesView() {
  const [deadlines, setDeadlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [urgencyFilter, setUrgencyFilter] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const data = await fetchDeadlines();
        setDeadlines(data);
      } catch (err) {
        console.error('Error fetching deadlines', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = deadlines.filter((d) => {
    if (!urgencyFilter) return true;
    return d.urgency === urgencyFilter;
  });

  function exportCSV() {
    if (!deadlines.length) return;
    const headers = ['Circular ID', 'Reference', 'Circular Title', 'Cutoff / Effective Date', 'Urgency', 'Applies To', 'Requirement Summary'];
    const rows = deadlines.map(d => [
      `"${d.id}"`,
      `"${d.ref}"`,
      `"${d.title.replace(/"/g, '""')}"`,
      `"${d.date_string}"`,
      `"${d.urgency}"`,
      `"${d.applies_to.replace(/"/g, '""')}"`,
      `"${d.summary.replace(/"/g, '""')}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `rbi_compliance_deadlines_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#F3F4F6] tracking-tight">
            Compliance Deadline & Effective Date Tracker
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8]">
            Track and audit statutory effective dates, reporting cutoff windows, and compliance transition milestones.
          </p>
        </div>

        <button
          onClick={exportCSV}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#13141C] border border-[#2D3042] hover:bg-[#0F1015] text-[#E2E4E9] text-xs font-semibold shadow-2xs transition-colors self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-[#C8BDF5]" />
          <span>Export Compliance CSV</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#13141C] p-4 rounded-2xl border border-[#232533] shadow-2xs flex items-center gap-2 overflow-x-auto text-xs">
        <span className="font-bold text-[#828D9F] uppercase tracking-wider text-[10px] mr-1">Urgency:</span>
        <button
          onClick={() => setUrgencyFilter('')}
          className={`px-3 py-1.5 rounded-lg border font-bold transition-all ${
            urgencyFilter === '' ? 'bg-[#C8BDF5] text-[#0B0C0E] font-semibold border-slate-900' : 'bg-[#13141C] text-[#94A3B8] border-[#232533]'
          }`}
        >
          All Deadlines ({deadlines.length})
        </button>
        <button
          onClick={() => setUrgencyFilter('Immediate Effect')}
          className={`px-3 py-1.5 rounded-lg border font-bold transition-all ${
            urgencyFilter === 'Immediate Effect' ? 'bg-rose-600 text-white border-rose-600' : 'bg-[#13141C] text-rose-700 border-rose-200'
          }`}
        >
          Immediate Effect
        </button>
        <button
          onClick={() => setUrgencyFilter('Statutory Cutoff')}
          className={`px-3 py-1.5 rounded-lg border font-bold transition-all ${
            urgencyFilter === 'Statutory Cutoff' ? 'bg-amber-600 text-white border-amber-600' : 'bg-[#13141C] text-amber-700 border-amber-200'
          }`}
        >
          Statutory Cutoff Dates
        </button>
        <button
          onClick={() => setUrgencyFilter('Compliance Mandate')}
          className={`px-3 py-1.5 rounded-lg border font-bold transition-all ${
            urgencyFilter === 'Compliance Mandate' ? 'bg-blue-600 text-white border-blue-600' : 'bg-[#13141C] text-blue-700 border-blue-200'
          }`}
        >
          Periodic / Daily Action Mandates
        </button>
      </div>

      {/* Timeline List View */}
      <div className="space-y-3.5">
        {loading ? (
          <div className="bg-[#13141C] p-12 rounded-2xl border border-[#232533] text-center text-[#64748B] text-sm">
            Compiling statutory compliance milestones...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-[#13141C] p-12 rounded-2xl border border-[#232533] text-center text-[#828D9F] text-sm">
            No compliance dates found for this filter.
          </div>
        ) : (
          filtered.map((item, idx) => (
            <div
              key={idx}
              className="bg-[#13141C] p-5 rounded-2xl border border-[#232533] shadow-2xs hover:border-[#2D3042] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {item.ref}
                  </span>
                  <span className="px-2 py-0.5 rounded font-bold uppercase tracking-wider text-[10px] bg-rose-50 text-rose-700 border border-rose-200">
                    {item.urgency}
                  </span>
                  <span className="text-[#828D9F] text-[11px] font-medium">
                    Type: {item.deadline_type}
                  </span>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-[#F3F4F6] leading-snug">
                  {item.title}
                </h3>

                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  {item.summary}
                </p>

                <div className="text-[11px] text-[#828D9F] pt-1">
                  <strong>Applies to:</strong> {item.applies_to}
                </div>
              </div>

              {/* Date Box on Right */}
              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#1E202B] gap-2">
                <div className="p-3 rounded-xl bg-[#0F1015] border border-[#232533] text-center min-w-[160px]">
                  <span className="text-[10px] font-bold text-[#828D9F] uppercase tracking-wider block">Cutoff / Effective Date</span>
                  <span className="text-sm font-extrabold text-emerald-700 block mt-0.5">{item.date_string}</span>
                </div>
                <Link
                  to={`/app/circulars/${item.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#C8BDF5] hover:text-blue-800"
                >
                  <span>Inspect Brief</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  );
}
