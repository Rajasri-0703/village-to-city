import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { PageId } from '../types';
import { apiFetch } from '../lib/api';

interface InfoPagesProps {
  mode: 'about' | 'contact' | 'privacy' | 'terms';
  onNavigate: (page: PageId) => void;
}

export const InfoPages: React.FC<InfoPagesProps> = ({ mode, onNavigate }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Relocation Support');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleContact = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/contact', {
      method: 'POST',
      body: JSON.stringify({ name, email, subject, message }),
    });
    setSubmitted(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  if (mode === 'about') {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="space-y-3">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
            About OoruToCity
          </h1>
          <p className="text-lg text-teal-700 dark:text-teal-400 font-medium">
            “Don&apos;t Just Find a Home. Find Your New Beginning.”
          </p>
        </div>

        <div className="space-y-4 text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            Every year, millions of students, engineers, healthcare workers, and families leave their hometowns and villages (“Ooru”) for opportunity in Indian cities. Finding an honest roof shouldn&apos;t require paying hefty brokerage fees or risking misleading listings.
          </p>
          <p>
            OoruToCity connects house seekers directly with property owners, compatible roommates, and vetted local services—paired with transparent move-in cost calculators and a 30-day settlement passport.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-teal-600" />
            <span>OoruToCity Trust Principles</span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Our six-step verification tracks owner identity, rental authorization, locality coordinates, rent and deposit clarity, room media, and current availability. We publish the exact checks completed rather than vague trust claims, and we always advise inspecting homes before transferring deposits.
          </p>
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={() => onNavigate('search')} className="px-5 py-2.5 text-sm font-semibold bg-teal-600 text-white rounded-lg">
            Find a Home
          </button>
          <button type="button" onClick={() => onNavigate('contact')} className="px-5 py-2.5 text-sm font-semibold border border-slate-300 dark:border-slate-700 rounded-lg">
            Contact Team
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'contact') {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Contact OoruToCity</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Questions about verification, city partnerships, or relocation help? Send us a message.
          </p>
        </div>

        {submitted && (
          <div className="p-4 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-sm text-teal-800 dark:text-teal-200">
            Thank you. Your message has been recorded and our team will respond via email.
          </div>
        )}

        <form onSubmit={handleContact} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-sm">
          <input type="text" required placeholder="Your Full Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <input type="email" required placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <input type="text" required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <textarea rows={4} required placeholder="Your message..." value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <button type="submit" className="px-6 py-2.5 text-sm font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-500">
            Send Message
          </button>
        </form>
      </div>
    );
  }

  if (mode === 'privacy') {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
        <p>OoruToCity protects user contact details, exact residential door numbers, and personal roommate preferences.</p>
        <ul className="list-disc pl-5 space-y-2">
          <li>Exact property door addresses remain masked unless an owner explicitly permits public display or confirms a visit request.</li>
          <li>Roommate phone numbers and emails are never displayed publicly; private messaging unlocks only after mutual connection acceptance.</li>
          <li>Browser geolocation is requested strictly upon explicit user action and consent.</li>
          <li>Passwords are hashed server-side using salted scrypt cryptography.</li>
        </ul>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Terms &amp; Conditions</h1>
      <p>By using OoruToCity, property owners, seekers, and service providers agree to publish accurate rental pricing, availability, and identity records.</p>
      <ul className="list-disc pl-5 space-y-2">
        <li>OoruToCity Trust verification reflects documented checks completed at review time and does not constitute a financial or physical safety guarantee.</li>
        <li>Sponsored service provider listings are explicitly marked so seekers can distinguish paid placements from organic listings.</li>
        <li>Abusive behaviour, fraudulent deposit requests, or discriminatory restrictions violating Indian law may result in immediate account suspension.</li>
      </ul>
    </div>
  );
};
