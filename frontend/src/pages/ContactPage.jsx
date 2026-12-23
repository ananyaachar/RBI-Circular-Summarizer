import React, { useState } from 'react';
import { Mail, Phone, Building2, Send, CheckCircle2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="min-h-screen bg-transparent relative z-10 flex flex-col">
      <Navbar />

      <main className="flex-1 py-12 lg:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          <div className="text-center max-w-xl mx-auto space-y-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#F3F4F6] tracking-tight">
              Get in Touch
            </h1>
            <p className="text-sm text-[#94A3B8]">
              Connecting banking compliance teams, fintech risk officers, and regulatory researchers with the RBI Circular Intelligence platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Contact Details */}
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-[#13141C] border border-[#232533] space-y-2">
                <Building2 className="w-5 h-5 text-[#C8BDF5]" />
                <div className="text-xs font-bold text-[#F3F4F6]">Institutional Workspace</div>
                <div className="text-xs text-[#94A3B8]">Cosmitude Technologies Private Limited</div>
              </div>

              <div className="p-5 rounded-2xl bg-[#13141C] border border-[#232533] space-y-2">
                <Mail className="w-5 h-5 text-[#C8BDF5]" />
                <div className="text-xs font-bold text-[#F3F4F6]">Enterprise Support</div>
                <div className="text-xs text-[#94A3B8] font-mono">compliance@cosmitude.com</div>
              </div>

              <div className="p-5 rounded-2xl bg-[#13141C] border border-[#232533] space-y-2">
                <Phone className="w-5 h-5 text-indigo-600" />
                <div className="text-xs font-bold text-[#F3F4F6]">Cosmitude Bridge Integration</div>
                <div className="text-xs text-[#94A3B8]">Dedicated Forum: #RBICirculars</div>
              </div>
            </div>

            {/* Contact Form */}
            <div className="md:col-span-2 p-6 sm:p-8 rounded-2xl bg-[#13141C] border border-[#232533] shadow-2xs">
              {submitted ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-[#F3F4F6]">Inquiry Received</h3>
                  <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
                    Thank you for reaching out. A compliance specialist from our Cosmitude team will contact your institution shortly.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#CBD5E1]">Full Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Priya Sharma"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#2D3042] bg-[#0B0C0E] text-xs text-[#F3F4F6] placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#CBD5E1]">Official Work Email</label>
                      <input
                        type="email"
                        required
                        placeholder="name@bank.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#2D3042] bg-[#0B0C0E] text-xs text-[#F3F4F6] placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#CBD5E1]">Institution Type</label>
                      <select className="w-full px-3.5 py-2.5 rounded-xl border border-[#2D3042] bg-[#0B0C0E] text-xs text-[#CBD5E1] focus:outline-none focus:border-[#C8BDF5]">
                        <option>Scheduled Commercial Bank</option>
                        <option>Small Finance Bank</option>
                        <option>Payments Bank</option>
                        <option>NBFC / Fintech</option>
                        <option>Audit / Legal Practice</option>
                        <option>Academic / Student</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#CBD5E1]">Organization Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. HDFC / Razorpay"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#2D3042] bg-[#0B0C0E] text-xs text-[#F3F4F6] placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#CBD5E1]">Message / Compliance Requirement</label>
                    <textarea
                      rows={4}
                      required
                      placeholder="Tell us about your regulatory monitoring needs or request a Bridge workspace demo..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#2D3042] bg-[#0B0C0E] text-xs text-[#F3F4F6] placeholder-[#64748B] focus:outline-none focus:border-[#C8BDF5]"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#181924] hover:bg-blue-600 text-white font-semibold text-xs transition-colors shadow-xs"
                  >
                    <span>Submit Institutional Inquiry</span>
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>

          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
