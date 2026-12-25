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
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-3"
          >
            <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
              <Icon size={18} />
            </span>
            <h2 className="text-base font-bold text-slate-950">{title}</h2>
            <p className="text-xs leading-relaxed text-slate-600">{desc}</p>
            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-700">
              <p className="flex items-center gap-2 font-mono text-[11px]">
                <Mail size={13} className="text-emerald-700" />
                {contact}
              </p>
              <p className="flex items-center gap-2 font-mono text-[11px]">
                <Phone size={13} className="text-emerald-700" />
                {phone}
              </p>
              <p className="flex items-center gap-2 text-[11px] text-slate-500">
                <Clock3 size={13} className="text-emerald-700" />
                {hours}
              </p>
            </div>
          </section>
        ))}
      </div>

      {/* Form + FAQ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">Send an operational inquiry</h2>
          <p className="mt-1 text-xs text-slate-600">
            Receive an instant reference number. For confidential driver grievances, please sign in
            and use the private Case Desk (<code className="font-mono">/incidents/new</code>).
          </p>

          {submittedRef ? (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 size={20} />
                <h3 className="text-sm font-bold">Inquiry logged successfully</h3>
              </div>
              <p className="text-xs text-emerald-900">
                Reference ID: <strong className="font-mono">{submittedRef}</strong>
              </p>
              <p className="text-xs text-emerald-900/80">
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
                className="inline-flex h-9 items-center rounded-xl border border-emerald-300 bg-white px-4 text-xs font-semibold text-emerald-900 hover:bg-emerald-100/60"
              >
                Submit another inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
                  {error}
                </div>
              ) : null}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rajesh Panda"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Work email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.in"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Routing desk
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white"
                >
                  <option>Operations &amp; Gate Desk</option>
                  <option>Supply &amp; FCFS Allocation</option>
                  <option>Weighbridge Reconciliation</option>
                  <option>Technical &amp; RBAC Support</option>
                  <option>DPDP Privacy &amp; DPO</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Message
                </label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your site, listing or trip reference, and how our team can help..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-700 px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800"
              >
                <Send size={15} />
                Submit inquiry
              </button>
            </form>
          )}
        </section>

        {/* FAQ Accordion */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">Frequently asked questions</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-start justify-between gap-3 text-left text-xs font-bold text-slate-900 hover:text-emerald-700"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180 text-emerald-700' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.a}</p>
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
