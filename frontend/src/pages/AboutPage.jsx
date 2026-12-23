import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, ArrowRight, FileText, Database, Bot, Lock } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-transparent relative z-10 flex flex-col">
      <Navbar />

      <main className="flex-1 py-12 lg:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          
          {/* Header */}
          <div className="space-y-4 border-b border-[#232533] pb-8">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#F3F4F6] tracking-tight">
              About the RBI Circular Intelligence Platform
            </h1>
            <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
              Designed as an enterprise regulatory intelligence system to solve the operational friction of manual compliance tracking in the Indian banking and fintech sector.
            </p>
          </div>

          {/* Section 1: The Core Mission */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#F3F4F6]">The Problem We Address</h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              The Reserve Bank of India (RBI) is the statutory regulator for banking, financial institutions, and payment systems in India. It issues regulatory circulars unpredictably—often late in the evening or right before statutory compliance deadlines.
            </p>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Compliance officers, legal analysts, and startup founders previously spent hours manually reading each PDF or web circular, doing line-by-line manual diffing to check whether a rule applies to Commercial Banks versus Payments Banks, and worrying about whether an extracted date or penalty was misread.
            </p>
          </section>

          {/* Section 2: Anti-Hallucination Engineering */}
          <section className="p-6 sm:p-8 rounded-2xl bg-[#13141C] border border-[#232533] space-y-4">
            <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm uppercase tracking-wider">
              <ShieldCheck className="w-5 h-5 text-indigo-600" />
              <span>Anti-Hallucination Regulatory Architecture</span>
            </div>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              In financial regulation, blind faith in AI is dangerous. An AI model that invents a deadline or confuses an advisory guideline with a statutory mandate can cause severe legal penalties. We designed a four-tier defense:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#232533]/80 space-y-1.5">
                <strong className="text-[#F3F4F6] block font-semibold">1. Zero-Temperature Strict Schema</strong>
                <p className="text-[#94A3B8]">The model runs with temperature 0 under a strict Pydantic JSON schema, completely forbidding external memory or speculation.</p>
              </div>
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#232533]/80 space-y-1.5">
                <strong className="text-[#F3F4F6] block font-semibold">2. Mandatory Verbatim Quoting</strong>
                <p className="text-[#94A3B8]">Every single extracted action requirement must be accompanied by an exact sentence quote copied from the circular text.</p>
              </div>
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#232533]/80 space-y-1.5">
                <strong className="text-[#F3F4F6] block font-semibold">3. Deterministic Code Verification</strong>
                <p className="text-[#94A3B8]">Standard Python code independently verifies that every quote and number exists character-for-character in the original document.</p>
              </div>
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#232533]/80 space-y-1.5">
                <strong className="text-[#F3F4F6] block font-semibold">4. Objective Legal Strength Rating</strong>
                <p className="text-[#94A3B8]">Code (not the AI) assigns [MUST], [SHOULD], or [MAY] classifications based on statutory modal verbs in the source quote.</p>
              </div>
            </div>
          </section>

          {/* Section 3: Cosmitude Bridge Integration */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#F3F4F6]">Enterprise Delivery via Cosmitude Bridge</h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Rather than forcing compliance teams to check yet another disconnected dashboard, the platform integrates directly with <strong>Cosmitude Bridge</strong>. Verified regulatory briefs are base64-encoded and published to the dedicated <code>#RBICirculars</code> forum, delivering real-time actionable notifications to banking teams across web and mobile.
            </p>
          </section>

          {/* Call to action */}
          <div className="p-6 rounded-2xl bg-[#C8BDF5] text-[#0B0C0E] font-semibold flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <div className="font-bold text-base">Ready to test the platform?</div>
              <div className="text-xs text-[#64748B]">Browse live indexed circulars and test the AI assistant.</div>
            </div>
            <Link
              to="/app/dashboard"
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs whitespace-nowrap transition-colors"
            >
              Enter Workspace
            </Link>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
