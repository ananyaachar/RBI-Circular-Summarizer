import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Sparkles,
  Calendar,
  MessageSquare,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import OpeningIntro, { shouldPlayOpeningIntro } from '../components/OpeningIntro';
import rbiHeroImg from '../assets/rbi_building_clean.png';

/* ─────────────────────────────────────────────────────────────
   Scroll-reveal wrapper — fades + rises in smoothly after a
   slight delay when scrolled into view.
───────────────────────────────────────────────────────────── */
function RevealBlock({ delay = 0, className = '', children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timerId = null;

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timerId = setTimeout(() => setVisible(true), delay);
          obs.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
    );

    obs.observe(el);
    return () => {
      obs.disconnect();
      if (timerId) clearTimeout(timerId);
    };
  }, [delay]);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0px)' : 'translateY(30px)',
        transition: 'opacity 750ms cubic-bezier(0.22, 1, 0.36, 1), transform 750ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'opacity, transform',
      }}
    >
      {children}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   BENTO SECTION — Full-space 4-card layout matching reference
───────────────────────────────────────────────────────────── */
function BentoSection() {
  return (
    <section className="bg-[#0B0C0E] py-12 lg:py-16 border-b border-[#1E202B] min-h-[calc(100vh-80px)] flex flex-col justify-center">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">

        {/* Section header */}
        <RevealBlock delay={80} className="text-center mb-8 lg:mb-10">
          <p className="text-base sm:text-lg text-[#94A3B8] font-normal tracking-wide">
            From RBI notifications to structured, actionable regulatory intelligence.
          </p>
        </RevealBlock>

        {/*
          4-Card Bento Grid (fills full space):
          ┌──────────────────────┬────────────────────────────────┐
          │                      │  Process & Analyse             │
          │  Collect & Ingest    ├───────────────┬────────────────┤
          │                      │  Extract      │  Deliver &     │
          │                      │  Obligations  │  Notify        │
          └──────────────────────┴───────────────┴────────────────┘
        */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:min-h-[640px] lg:h-[calc(100vh-200px)] lg:max-h-[780px]">

          {/* ── Card 1: Collect & Ingest (left, full height) ── */}
          <RevealBlock delay={180} className="lg:col-span-6 h-full">
            <div className="relative h-full min-h-[420px] rounded-2xl overflow-hidden bg-[#13141C] border border-[#232533] hover:border-[#C8BDF5]/35 transition-colors duration-300 flex flex-col justify-between p-8 sm:p-10">
              {/* Architectural background visual */}
              <div
                className="absolute inset-0 opacity-45 bg-cover bg-right-bottom pointer-events-none scale-105"
                style={{ backgroundImage: `url(${rbiHeroImg})` }}
              />
              <div className="absolute inset-0 bg-gradient-to-br from-[#0B0C0E]/90 via-[#0B0C0E]/55 to-[#13141C]/20 pointer-events-none" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/85 via-transparent to-transparent pointer-events-none" />

              {/* Top copy */}
              <div className="relative z-10 max-w-sm">
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#F3F4F6] tracking-tight leading-snug mb-3.5">
                  Collect &amp; Ingest
                </h2>
                <p className="text-sm sm:text-[15px] text-[#CBD5E1] leading-relaxed">
                  Automatically fetches new RBI notifications from the official RSS feed and keeps the platform up to date.
                </p>
              </div>

              {/* Frosted glass checklist */}
              <div className="relative z-10 mt-8 mb-2">
                <div className="inline-flex flex-col gap-3.5 bg-[#13141C]/75 backdrop-blur-md border border-[#F3F4F6]/15 rounded-xl px-6 py-5 shadow-2xl">
                  <div className="flex items-center gap-3.5 text-sm sm:text-[15px] text-[#F3F4F6] font-medium">
                    <CheckCircle2 className="w-5 h-5 text-[#C8BDF5] shrink-0" />
                    <span>Monitors RBI notifications</span>
                  </div>
                  <div className="flex items-center gap-3.5 text-sm sm:text-[15px] text-[#F3F4F6] font-medium">
                    <CheckCircle2 className="w-5 h-5 text-[#C8BDF5] shrink-0" />
                    <span>Ingests new circulars automatically</span>
                  </div>
                </div>
              </div>
            </div>
          </RevealBlock>

          {/* ── Right column: 3 cards stacked ── */}
          <div className="lg:col-span-6 flex flex-col gap-5 h-full">

            {/* ── Card 2: Process & Analyse (top-right, wide) ── */}
            <RevealBlock delay={320} className="flex-[1.1] min-h-[260px]">
              <div className="h-full rounded-2xl bg-[#13141C] border border-[#232533] hover:border-[#C8BDF5]/35 transition-colors duration-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 p-8 sm:p-9 overflow-hidden">
                {/* Text side */}
                <div className="flex-1 min-w-0">
                  <h2 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight mb-3">
                    Process &amp; Analyse
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[#94A3B8] leading-relaxed">
                    Cleans, de-duplicates and groups circulars, then uses Gemini 3.1 Flash-Lite to generate concise summaries and classify directives (MUST, SHOULD and MAY).
                  </p>
                </div>

                {/* AI Summary UI graphic */}
                <div className="shrink-0 w-full sm:w-64 bg-[#1A1C28] border border-[#2B2E3E] rounded-xl p-5 flex flex-col gap-4 shadow-xl">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-[#232636] border border-[#2F3347] flex items-center justify-center text-[#94A3B8] shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="flex-1 space-y-2.5 pt-0.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F3F4F6]">
                        <Sparkles className="w-3.5 h-3.5 text-[#C8BDF5]" />
                        <span>AI Summary</span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="h-2 bg-[#2B2E3E] rounded-full w-full" />
                        <div className="h-2 bg-[#2B2E3E] rounded-full w-11/12" />
                        <div className="h-2 bg-[#2B2E3E] rounded-full w-4/5" />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <span className="px-3 py-1 rounded-full bg-[#C8BDF5] text-[#0B0C0E] text-[11px] font-bold tracking-wide">
                      MUST
                    </span>
                    <span className="px-3 py-1 rounded-full bg-[#242736] text-[#CBD5E1] text-[11px] font-semibold tracking-wide border border-[#2F3347]">
                      SHOULD
                    </span>
                    <span className="px-3 py-1 rounded-full bg-[#242736] text-[#94A3B8] text-[11px] font-semibold tracking-wide border border-[#2F3347]">
                      MAY
                    </span>
                  </div>
                </div>
              </div>
            </RevealBlock>

            {/* ── Bottom row: Cards 3 & 4 side by side ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 flex-1">

              {/* ── Card 3: Extract Obligations ── */}
              <RevealBlock delay={460} className="h-full">
                <Link
                  to="/app/deadlines"
                  className="h-full min-h-[220px] rounded-2xl bg-[#13141C] border border-[#232533] hover:border-[#C8BDF5]/35 transition-colors duration-300 p-8 flex flex-col justify-start text-left group"
                >
                  <h2 className="text-xl sm:text-2xl font-semibold text-[#F3F4F6] tracking-tight mb-3 group-hover:text-[#C8BDF5] transition-colors">
                    Extract Obligations
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[#94A3B8] leading-relaxed">
                    Identifies applicable entities, compliance requirements and key deadlines from each circular.
                  </p>
                </Link>
              </RevealBlock>

              {/* ── Card 4: Deliver & Notify ── */}
              <RevealBlock delay={600} className="h-full">
                <Link
                  to="/app/circulars"
                  className="h-full min-h-[220px] rounded-2xl bg-[#13141C] border border-[#232533] hover:border-[#C8BDF5]/35 transition-colors duration-300 p-8 flex flex-col justify-start text-left group"
                >
                  <h2 className="text-xl sm:text-2xl font-semibold text-[#F3F4F6] tracking-tight mb-3 group-hover:text-[#C8BDF5] transition-colors">
                    Deliver &amp; Notify
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[#94A3B8] leading-relaxed">
                    Provides a searchable platform to explore circulars, track updates with alerts and integrate with Cosmitude Bridge.
                  </p>
                </Link>
              </RevealBlock>

            </div>
          </div>
        </div>

      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────
   LANDING PAGE
───────────────────────────────────────────────────────────── */
export default function LandingPage() {
  const [showIntro, setShowIntro] = useState(() => shouldPlayOpeningIntro());
  const [heroReady, setHeroReady] = useState(() => !shouldPlayOpeningIntro());

  const fourFeatures = [
    { icon: FileText,     title: 'Track Circulars',      desc: 'Continuous RBI monitoring',        link: '/app/circulars'  },
    { icon: Sparkles,     title: 'AI Summaries',          desc: 'Clear, structured insights',       link: '/app/circulars'  },
    { icon: Calendar,     title: 'Extract Obligations',   desc: 'Key requirements and deadlines',   link: '/app/deadlines'  },
    { icon: MessageSquare,title: 'Ask RBI',               desc: 'Get answers from circulars',       link: '/app/ask-rbi'    },
  ];

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F3F4F6] flex flex-col font-sans selection:bg-[#C8BDF5] selection:text-[#0B0C0E]">
      {showIntro && (
        <OpeningIntro
          onRevealHero={() => setHeroReady(true)}
          onComplete={() => setShowIntro(false)}
        />
      )}

      <Navbar />

      {/* ================================================================== */}
      {/* 1. HERO SECTION                                                      */}
      {/* ================================================================== */}
      <section className="relative overflow-hidden bg-[#0B0C0E] border-b border-[#1E202B]">

        {/* Background Architectural Visual */}
        <div
          className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
          style={{
            opacity: heroReady ? 1 : 0,
            transform: heroReady ? 'scale(1)' : 'scale(1.04)',
            transition: 'opacity 950ms cubic-bezier(0.22, 1, 0.36, 1) 180ms, transform 1100ms cubic-bezier(0.22, 1, 0.36, 1) 180ms',
          }}
        >
          <img
            src={rbiHeroImg}
            alt="Reserve Bank of India architectural facade"
            className="w-full h-full object-cover object-right-top opacity-95 lg:opacity-100"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C0E] via-[#0B0C0E]/60 to-transparent sm:w-3/5 w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E] via-transparent to-transparent h-28 bottom-0" />
        </div>

        {/* Hero Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 pt-20 pb-20 sm:pt-24 sm:pb-24 lg:pt-28 lg:pb-32 min-h-[560px] flex flex-col justify-center">
          <div className="max-w-2xl space-y-7 text-left">

            <h1
              className="text-4xl sm:text-5xl lg:text-[56px] font-medium tracking-tight text-[#F3F4F6] leading-[1.14]"
              style={{
                opacity: heroReady ? 1 : 0,
                transform: heroReady ? 'translateY(0px)' : 'translateY(26px)',
                transition: 'opacity 750ms cubic-bezier(0.22, 1, 0.36, 1) 160ms, transform 750ms cubic-bezier(0.22, 1, 0.36, 1) 160ms',
              }}
            >
              A Smarter Perspective on <br />
              <span className="text-[#C8BDF5] font-semibold">Financial Regulation</span>
            </h1>

            <p
              className="text-base sm:text-[17px] text-[#94A3B8] leading-relaxed font-normal max-w-xl"
              style={{
                opacity: heroReady ? 1 : 0,
                transform: heroReady ? 'translateY(0px)' : 'translateY(22px)',
                transition: 'opacity 750ms cubic-bezier(0.22, 1, 0.36, 1) 290ms, transform 750ms cubic-bezier(0.22, 1, 0.36, 1) 290ms',
              }}
            >
              Transforming complex RBI circulars into clear insights, structural compliance obligations and actionable intelligence for the financial ecosystem.
            </p>

            <div
              className="pt-2"
              style={{
                opacity: heroReady ? 1 : 0,
                transform: heroReady ? 'translateY(0px)' : 'translateY(20px)',
                transition: 'opacity 750ms cubic-bezier(0.22, 1, 0.36, 1) 400ms, transform 750ms cubic-bezier(0.22, 1, 0.36, 1) 400ms',
              }}
            >
              <Link
                to="/app/dashboard"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] font-semibold text-sm transition-all shadow-md active:scale-[0.98] group"
              >
                <span>Explore Platform</span>
                <ArrowRight className="w-4 h-4 text-[#0B0C0E] group-hover:translate-x-0.5 transition-transform stroke-[2.2]" />
              </Link>
            </div>

          </div>
        </div>

        {/* ── Four-Feature Strip ── */}
        <div className="relative z-10 border-t border-[#1E202B] bg-[#0B0C0E]/95 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1E202B]">
              {fourFeatures.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={idx}
                    to={item.link}
                    className="py-5 px-4 sm:px-6 flex items-center gap-4 group hover:bg-[#12131A] transition-colors"
                  >
                    <div className="w-10 h-10 rounded-lg bg-transparent flex items-center justify-center text-[#C8BDF5] group-hover:scale-105 transition-transform shrink-0">
                      <Icon className="w-6 h-6 stroke-[1.6]" />
                    </div>
                    <div className="text-left overflow-hidden">
                      <div className="text-sm font-semibold text-[#F3F4F6] group-hover:text-white transition-colors truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#94A3B8] font-normal truncate">
                        {item.desc}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

      </section>

      {/* ================================================================== */}
      {/* 2. BENTO CARD GRID                                                  */}
      {/* ================================================================== */}
      <BentoSection />

      {/* ================================================================== */}
      {/* 3. BOTTOM CALL TO ACTION                                            */}
      {/* ================================================================== */}
      <section className="py-20 lg:py-24 bg-[#0B0C0E]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F3F4F6]">
            Ready to streamline your RBI regulatory workflow?
          </h2>
          <p className="text-base text-[#94A3B8] max-w-2xl mx-auto leading-relaxed">
            Access live circular feeds, structured Gemini 3.1 summaries, statutory deadline trackers, and verified regulatory intelligence today.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/signup"
              className="px-6 py-3.5 rounded-lg bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] font-semibold text-sm transition-all shadow-md active:scale-[0.98]"
            >
              Get Started Free
            </Link>
            <Link
              to="/app/dashboard"
              className="px-6 py-3.5 rounded-lg bg-[#14151E] hover:bg-[#1C1E2B] text-[#F3F4F6] font-medium text-sm border border-[#2B2E3E] transition-all"
            >
              Explore Live Dashboard
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
