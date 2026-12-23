import React, { useState } from 'react';
import { MapPin, ArrowRight } from 'lucide-react';
import type { CityInfo } from '../types';
import { formatINR } from '../lib/api';

interface ExploreCitiesPageProps {
  cities: CityInfo[];
  onBrowseCity: (cityName: string) => void;
}

export const ExploreCitiesPage: React.FC<ExploreCitiesPageProps> = ({ cities, onBrowseCity }) => {
  const [selectedCity, setSelectedCity] = useState<CityInfo | null>(cities[0] ?? null);
  const [filterText, setFilterText] = useState('');

  const filtered = cities.filter(
    (c) =>
      c.name.toLowerCase().includes(filterText.toLowerCase()) ||
      c.state.toLowerCase().includes(filterText.toLowerCase())
  );

  const active = selectedCity ? cities.find((c) => c.id === selectedCity.id) ?? filtered[0] : filtered[0];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Explore Indian Cities
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Real listing counts, average rents computed from live properties, transit corridors, colleges, and job hubs.
          </p>
        </div>
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filter by city or state..."
          className="px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 w-full sm:w-64"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* City Selector List */}
        <div className="lg:col-span-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2.5">
          {filtered.map((c) => {
            const isActive = active?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCity(c)}
                className={`text-left p-3.5 rounded-xl border transition-colors ${
                  isActive
                    ? 'border-teal-600 bg-white dark:bg-slate-900 ring-1 ring-teal-600'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-slate-900 dark:text-white">{c.name}</span>
                  <span className="font-mono-nums text-xs text-teal-700 dark:text-teal-400 font-semibold">
                    {c.available_count} homes
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{c.state}</div>
              </button>
            );
          })}
        </div>

        {/* City Detail Panel */}
        {active && (
          <div className="lg:col-span-8 p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
              <div>
                <div className="text-xs font-medium text-teal-700 dark:text-teal-400">{active.state}, India</div>
                <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-1">{active.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => onBrowseCity(active.name)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-500"
              >
                <span>Browse Homes in {active.name}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* Real DB figures or honest Data unavailable */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <div className="text-xs text-slate-500">Available Listings</div>
                <div className="font-mono-nums text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {active.available_count}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <div className="text-xs text-slate-500">Average Monthly Rent</div>
                <div className="font-mono-nums text-xl font-bold text-teal-700 dark:text-teal-400 mt-1">
                  {active.avg_rent ? formatINR(active.avg_rent) : 'Data unavailable'}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <div className="text-xs text-slate-500">Starting Rent</div>
                <div className="font-mono-nums text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {active.min_rent ? formatINR(active.min_rent) : 'Data unavailable'}
                </div>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <h3 className="font-display font-bold text-slate-900 dark:text-white">City Overview</h3>
                <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{active.overview}</p>
              </div>

              <div>
                <h3 className="font-display font-bold text-slate-900 dark:text-white">Popular Residential Localities</h3>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  {active.popular_localities.length > 0 ? active.popular_localities.join(' · ') : 'Data unavailable'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="font-display font-semibold text-slate-900 dark:text-white mb-1">Public Transport</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{active.transport_info}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="font-display font-semibold text-slate-900 dark:text-white mb-1">Employment &amp; IT Hubs</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{active.employment_hubs}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="font-display font-semibold text-slate-900 dark:text-white mb-1">Colleges &amp; Universities</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{active.educational_institutions}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="font-display font-semibold text-slate-900 dark:text-white mb-1">Essential Facilities</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{active.essential_facilities}</p>
                </div>
              </div>

              <div className="text-xs text-slate-500 flex items-center gap-1.5 pt-2">
                <MapPin className="h-3.5 w-3.5" />
                <span>Coordinates: {active.latitude}, {active.longitude}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
