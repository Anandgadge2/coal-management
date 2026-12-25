'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Send,
  ChevronDown,
  Phone,
  Mail,
  Clock3,
  ShieldAlert,
  Wrench,
  Scale,
} from 'lucide-react';

const DESKS = [
  {
    icon: Wrench,
    title: 'Technical & Login Support',
    contact: 'ops-support@coalflow.demo',
    phone: '+91 674-555-0142',
    hours: '07:00 – 22:00 IST (Mon–Sat)',
    desc: 'Account provisioning, RBAC role updates, portal access, and API health.',
  },
  {
    icon: Scale,
    title: 'Gate & Weighbridge Desk',
    contact: 'gate-desk@coalflow.demo',
    phone: '+91 676-555-0188',
    hours: '24×7 Operational Shift (IST)',
    desc: 'QR pass revocation, physical plate mismatch escalations, and slip corrections.',
  },
  {
    icon: ShieldAlert,
    title: 'DPO & Grievance Desk',
    contact: 'dpo@coalflow.demo',
    phone: '+91 674-555-0199',
    hours: '09:30 – 18:30 IST (Mon–Fri)',
    desc: 'DPDP Act 2023 access/erasure requests and confidential driver incident routing.',
  },
];

const FAQS = [
  {
    q: 'How do I access a role portal such as Supply, Offers, or Analytics?',
    a: 'Click "Sign in" in the top right and select any of the pre-configured pilot roles (Supplier Officer, Buyer, Dispatcher, Driver, Gate Officer, Weigh Operator, Supervisor, Case Worker, or Administrator). You will land directly in that role’s home workspace.',
  },
  {
    q: 'Can drivers file an incident report without their employer seeing it?',
    a: 'Yes. Driver grievance narratives are isolated at the PostgreSQL query boundary from employer and transporter roles and route exclusively to authorised Case Workers.',
  },
  {
    q: 'What is the difference between Rolling 3-Day and Fixed 3-Day quota buckets?',
    a: 'Rolling 3-Day buckets allow unused allocation allowance to slide forward across eligible service days inside the active window, whereas Fixed 3-Day buckets strictly bound lifting to each 3-day tranche for predictable siding load.',
  },
  {
    q: 'How does CoalFlow handle excess weight at the weighbridge?',
    a: 'When a manual gross/tare slip produces a net weight exceeding the reserved gate hold tolerance, CoalFlow automatically flags an exception and routes it to the Site Supervisor before the truck is cleared for exit.',
  },
  {
    q: 'How can I export my personal data under DPDP Act 2023?',
    a: 'Sign in and visit the Privacy & DPDP compliance page (/privacy), then click "Export my data (JSON)" to download your profile, role scope, preferences, and onboarding history from GET /api/v1/me/privacy.',
  },
];

export function SupportClient() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('Operations & Gate Desk');
  const [message, setMessage] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in your name, work email, and message.');
      return;
    }
    setError(null);
    const ref = `CF-SUP-${String(Math.floor(100000 + Math.random() * 899999))}`;
    setSubmittedRef(ref);
  }

  return (
    <div className="space-y-10">
      {/* Contact Desks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {DESKS.map(({ icon: Icon, title, contact, phone, hours, desc }) => (
          <section
            key={title}
            className="border border-white/10 bg-[#111111] p-6 space-y-3"
          >
            <span className="inline-grid h-10 w-10 place-items-center border border-[#f59723]/30 bg-[#f59723]/10 text-[#f59723]">
              <Icon size={18} />
            </span>
            <h2 className="text-base font-bold uppercase tracking-wide text-white">{title}</h2>
            <p className="text-xs leading-relaxed text-neutral-400">{desc}</p>
            <div className="space-y-1.5 border-t border-white/10 pt-3 text-xs text-neutral-300">
              <p className="flex items-center gap-2 font-mono text-[11px]">
                <Mail size={13} className="text-[#f59723]" />
                {contact}
              </p>
              <p className="flex items-center gap-2 font-mono text-[11px]">
                <Phone size={13} className="text-[#f59723]" />
                {phone}
              </p>
              <p className="flex items-center gap-2 text-[11px] text-neutral-500">
                <Clock3 size={13} className="text-[#f59723]" />
                {hours}
              </p>
            </div>
          </section>
        ))}
      </div>

      {/* Form + FAQ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 border border-white/10 bg-[#111111] p-6 sm:p-8">
          <h2 className="text-lg font-bold uppercase tracking-wide text-white">Send an Operational Inquiry</h2>
          <p className="mt-1 text-xs text-neutral-400">
            Receive an instant reference number. For confidential driver grievances, please sign in
            and use the private Case Desk (<code className="font-mono text-[#f59723]">/incidents/new</code>).
          </p>

          {submittedRef ? (
            <div className="mt-6 border border-[#f59723]/40 bg-[#f59723]/10 p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#f59723]">
                <CheckCircle2 size={20} />
                <h3 className="text-sm font-bold uppercase tracking-wide">Inquiry Logged Successfully</h3>
              </div>
              <p className="text-xs text-white">
                Reference ID: <strong className="font-mono text-[#f59723]">{submittedRef}</strong>
              </p>
              <p className="text-xs text-neutral-300">
                Thank you, {name}. Our {category} team responds during IST operating hours.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmittedRef(null);
                  setName('');
                  setEmail('');
                  setMessage('');
                }}
                className="inline-flex h-9 items-center border border-[#f59723]/45 bg-black/50 px-4 text-xs font-bold uppercase tracking-wider text-[#f59723] hover:bg-[#f59723] hover:text-black"
              >
                Submit Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error ? (
                <div className="border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs font-semibold text-rose-300">
                  {error}
                </div>
              ) : null}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rajesh Panda"
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#f59723] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-300 mb-1.5">
                    Work Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.in"
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#f59723] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-300 mb-1.5">
                  Routing Desk
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                >
                  <option>Operations &amp; Gate Desk</option>
                  <option>Supply &amp; FCFS Allocation</option>
                  <option>Weighbridge Reconciliation</option>
                  <option>Technical &amp; RBAC Support</option>
                  <option>DPDP Privacy &amp; DPO</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-300 mb-1.5">
                  Message
                </label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your site, listing or trip reference, and how our team can help..."
                  className="w-full border border-white/15 bg-[#0a0a0a] p-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#f59723] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-11 items-center gap-2 bg-[#f59723] px-6 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
              >
                <Send size={15} />
                Submit Inquiry
              </button>
            </form>
          )}
        </section>

        {/* FAQ Accordion */}
        <section className="lg:col-span-5 border border-white/10 bg-[#111111] p-6">
          <h2 className="text-lg font-bold uppercase tracking-wide text-white">Frequently Asked Questions</h2>
          <div className="mt-4 divide-y divide-white/10">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-start justify-between gap-3 text-left text-xs font-bold text-white hover:text-[#f59723]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-neutral-500 transition-transform ${
                        isOpen ? 'rotate-180 text-[#f59723]' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <p className="mt-2 text-xs leading-relaxed text-neutral-400">{item.a}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
