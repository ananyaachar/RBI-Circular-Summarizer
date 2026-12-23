import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-transparent relative z-10 flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-20">
        <div className="max-w-md w-full bg-[#13141C] border border-[#232533] rounded-2xl p-8 text-center space-y-5 shadow-2xl">
          <div className="text-5xl font-extrabold text-[#C8BDF5] tracking-tight font-mono">
            404
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-[#F3F4F6]">Page Not Found</h1>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              The page you requested does not exist or may have been moved.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#2D3042] bg-[#0F1015] hover:bg-[#181924] text-[#CBD5E1] text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
            <Link
              to="/app/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] text-xs font-semibold transition-colors"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
