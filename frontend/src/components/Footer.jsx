import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, CheckCircle2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';

export default function Footer() {
  const { isHome } = useTheme();
  const { isAdmin } = useAuth() || {};
  return (
    <footer
      className={`${
        isHome ? 'bg-[#0B0C0E]' : 'bg-[#0F1015]/90 backdrop-blur-xl relative z-10'
      } text-[#94A3B8] text-sm border-t border-[#1E202B]`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 lg:gap-12 pb-10 border-b border-[#1E202B]">
          
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-4 text-left">
            <div className="flex items-center gap-3.5">
              <BrandLogo className="w-11 h-11 shrink-0" />
              <span className="font-bold text-[#F3F4F6] text-xl tracking-tight">
                RBI Circular Intelligence
              </span>
            </div>
            <p className="text-[#94A3B8] text-xs sm:text-sm leading-relaxed max-w-md">
              An institutional regulatory technology platform transforming complex Reserve Bank of India notifications into structured, verified compliance intelligence for banks, fintechs, and financial researchers.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#94A3B8] pt-1">
              <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> Source: rbi.org.in
              </span>
              <span className="text-[#303344]">•</span>
              <span className="flex items-center gap-1.5 text-[#C8BDF5] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> Cosmitude Bridge Connected
              </span>
            </div>
          </div>

          {/* Platform Navigation */}
          <div className="space-y-3 text-left">
            <div className="font-semibold text-[#F3F4F6] text-xs uppercase tracking-wider">
              Platform & Features
            </div>
            <ul className="space-y-2 text-xs">
              <li><Link to="/" className="hover:text-[#C8BDF5] transition-colors">Home</Link></li>
              <li><Link to="/about" className="hover:text-[#C8BDF5] transition-colors">About the Platform</Link></li>
              <li><a href="/#features" className="hover:text-[#C8BDF5] transition-colors">Capabilities & Modules</a></li>
              <li><a href="/#how-it-works" className="hover:text-[#C8BDF5] transition-colors">How It Works</a></li>
              <li><Link to="/contact" className="hover:text-[#C8BDF5] transition-colors">Institutional Contact</Link></li>
            </ul>
          </div>

          {/* Regulatory Sources & Workspaces */}
          <div className="space-y-3 text-left">
            <div className="font-semibold text-[#F3F4F6] text-xs uppercase tracking-wider">
              Regulatory References
            </div>
            <ul className="space-y-2 text-xs">
              <li>
                <a
                  href="https://www.rbi.org.in"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#C8BDF5] transition-colors"
                >
                  <span>Reserve Bank of India Portal</span>
                  <ExternalLink className="w-3 h-3 text-[#64748B]" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.rbi.org.in/notifications_rss.xml"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#C8BDF5] transition-colors"
                >
                  <span>Official Notifications RSS</span>
                  <ExternalLink className="w-3 h-3 text-[#64748B]" />
                </a>
              </li>
              <li>
                <Link to="/app/dashboard" className="hover:text-[#C8BDF5] transition-colors">
                  Application Workspace
                </Link>
              </li>
              {isAdmin && (
                <li>
                  <Link to="/app/monitoring" className="hover:text-[#C8BDF5] transition-colors">
                    System Health & Telemetry
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Disclaimer & Bottom Bar */}
        <div className="pt-8 space-y-4 text-left">
          <div className="p-4 rounded-xl bg-[#0F1015] border border-[#1E202B] text-[11px] leading-relaxed text-[#94A3B8]">
            <strong className="text-[#F3F4F6] font-semibold block mb-1">Institutional Legal Disclaimer:</strong>
            RBI Circular Intelligence is an independently developed regulatory intelligence platform. It is not affiliated with or endorsed by the Reserve Bank of India. AI-generated summaries are provided for informational purposes only and do not replace the original circular or professional compliance advice. Always verify directives against the authoritative circular published on rbi.org.in.
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B] pt-2">
            <div>
              © {new Date().getFullYear()} RBI Circular Intelligence Platform. All rights reserved.
            </div>
            <div className="flex items-center gap-6">
              <Link to="/about" className="hover:text-[#F3F4F6] transition-colors">Architecture & Methodology</Link>
              <Link to="/contact" className="hover:text-[#F3F4F6] transition-colors">Contact</Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
