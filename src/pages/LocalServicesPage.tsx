import React, { useState, useEffect } from 'react';
import { Wrench, Phone, Plus } from 'lucide-react';
import type { CityInfo, PageId, ServiceListing, User } from '../types';
import { apiFetch } from '../lib/api';

interface LocalServicesPageProps {
  cities: CityInfo[];
  user: User | null;
  onNavigate: (page: PageId) => void;
}

const SERVICE_CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'packers_movers', label: 'Packers & Movers' },
  { value: 'furniture_rental', label: 'Furniture Rental' },
  { value: 'internet', label: 'Internet Providers' },
  { value: 'cleaning', label: 'Cleaning Services' },
  { value: 'laundry', label: 'Laundry Services' },
  { value: 'local_transport', label: 'Local Transport' },
  { value: 'household', label: 'Essential Household Services' },
];

export const LocalServicesPage: React.FC<LocalServicesPageProps> = ({ cities, user, onNavigate }) => {
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [city, setCity] = useState('All');
  const [category, setCategory] = useState('All');
  const [q, setQ] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    businessName: '',
    category: 'packers_movers',
    city: 'Bengaluru',
    locality: '',
    contactPhone: '',
    contactEmail: '',
    title: '',
    description: '',
    priceRange: '',
    serviceAreas: '',
  });

  const loadServices = async () => {
    const params = new URLSearchParams();
    if (city !== 'All') params.set('city', city);
    if (category !== 'All') params.set('category', category);
    if (q.trim()) params.set('q', q.trim());
    const res = await apiFetch<{ services: ServiceListing[] }>(`/api/services?${params.toString()}`);
    setServices(res.services);
  };

  useEffect(() => {
    loadServices();
  }, [city, category, q]);

  const handleSubmitService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      await apiFetch('/api/services', { method: 'POST', body: JSON.stringify(form) });
      setShowAdd(false);
      setFeedback('Your local service listing has been published.');
      setForm({
        businessName: '',
        category: 'packers_movers',
        city: 'Bengaluru',
        locality: '',
        contactPhone: '',
        contactEmail: '',
        title: '',
        description: '',
        priceRange: '',
        serviceAreas: '',
      });
      loadServices();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to publish service.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Wrench className="h-6 w-6 text-teal-600" />
            <span>Local Services Marketplace</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Relocation essentials across Indian cities. Sponsored and partner providers are clearly labeled.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (user ? setShowAdd((v) => !v) : onNavigate('login'))}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg"
        >
          <Plus className="h-4 w-4" />
          <span>Register as Service Provider</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-sm text-teal-800 dark:text-teal-200">
          {feedback}
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleSubmitService} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-teal-600 space-y-4 text-sm">
          <h2 className="font-display text-lg font-bold">List a Local Settlement Service</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" required placeholder="Business Name" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>
            <select value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              {cities.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
            <input type="text" required placeholder="Service Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="text" required placeholder="Price Range (e.g. ₹999 - ₹2,500)" value={form.priceRange} onChange={(e) => setForm({ ...form, priceRange: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="text" required placeholder="Contact Phone (+91...)" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="text" placeholder="Service Areas / Localities" value={form.serviceAreas} onChange={(e) => setForm({ ...form, serviceAreas: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="email" placeholder="Contact Email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          </div>
          <textarea rows={2} placeholder="Service description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <div className="flex gap-2">
            <button type="submit" className="px-5 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg">Publish Service</button>
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-xs border rounded-lg">Cancel</button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm">
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search packers, broadband, furniture..." className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
        <select value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
          <option value="All">All Cities</option>
          {cities.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
          <option value="All">All Categories</option>
          {SERVICE_CATEGORIES.map((cat) => (
            <option key={cat.value} value={cat.value}>{cat.label}</option>
          ))}
        </select>
      </div>

      {services.length === 0 ? (
        <div className="p-10 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
          No service providers match your filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((s) => (
            <div key={s.id} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{s.city} · {SERVICE_CATEGORIES.find((c) => c.value === s.category)?.label || s.category}</span>
                  <span className="font-mono-nums font-semibold text-slate-700 dark:text-slate-300">
                    {s.rating.toFixed(1)} / 5
                  </span>
                </div>
                {s.is_sponsored === 1 && (
                  <div className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    Sponsored Partner Listing
                  </div>
                )}
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">{s.title}</h3>
                <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {s.business_name} {s.is_verified === 1 ? '· Verified Partner' : ''}
                </div>
                <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400">{s.description}</p>
                <div className="mt-2 text-xs text-slate-500">Areas: {s.service_areas}</div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono-nums font-bold text-slate-900 dark:text-white">{s.price_range}</span>
                <a
                  href={`tel:${s.contact_phone}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-400 hover:underline font-mono-nums"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{s.contact_phone}</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
