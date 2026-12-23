import React, { useState, useEffect } from 'react';
import {
  Search,
  Navigation,
  MapPin,
  ShieldCheck,
  Users,
  Calculator,
  Compass,
  ChevronDown,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import type { CityInfo, LocationHint, PageId, Property, RoommateProfile } from '../types';
import { apiFetch, formatINR, PROPERTY_TYPES } from '../lib/api';
import { PropertyCard } from '../components/PropertyCard';

interface HomePageProps {
  cities: CityInfo[];
  properties: Property[];
  stats: {
    totalProperties: number;
    verifiedProperties: number;
    totalCities: number;
    totalRoommates: number;
    totalServices: number;
  };
  onNavigate: (page: PageId, params?: Record<string, string | number>) => void;
  onOpenProperty: (id: number) => void;
  onToggleFavourite: (id: number) => void;
  onSearchSubmit: (filters: {
    q: string;
    city: string;
    maxRent: string;
    propertyType: string;
    lat?: number;
    lng?: number;
  }) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  cities,
  properties,
  stats,
  onNavigate,
  onOpenProperty,
  onToggleFavourite,
  onSearchSubmit,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('All');
  const [maxRent, setMaxRent] = useState('');
  const [propertyType, setPropertyType] = useState('All');
  const [hints, setHints] = useState<{ locations: LocationHint[]; localities: Array<{ locality: string; city: string; pin_code: string }> }>({
    locations: [],
    localities: [],
  });
  const [showHints, setShowHints] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [roommatesPreview, setRoommatesPreview] = useState<RoommateProfile[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    apiFetch<{ profiles: RoommateProfile[] }>('/api/roommates')
      .then((res) => setRoommatesPreview(res.profiles.slice(0, 3)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setHints({ locations: [], localities: [] });
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ locations: LocationHint[]; localities: Array<{ locality: string; city: string; pin_code: string }> }>(
        `/api/locations/search?q=${encodeURIComponent(searchQuery.trim())}`
      )
        .then(setHints)
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is not supported on this device.');
      return;
    }
    const confirmed = window.confirm(
      'OoruToCity requests your current GPS location to find nearby affordable rentals. Allow location access?'
    );
    if (!confirmed) return;
    setGeoStatus('Requesting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(null);
        onSearchSubmit({
          q: '',
          city: 'All',
          maxRent,
          propertyType,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setGeoStatus('Location permission denied or unavailable. Please search by city or PIN code.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const recentProperties = properties.slice(0, 3);
  const affordableProperties = [...properties].sort((a, b) => a.monthly_rent - b.monthly_rent).slice(0, 3);
  const verifiedProperties = properties.filter((p) => p.verification_status === 'verified').slice(0, 3);

  const faqs = [
    {
      q: 'How does OoruToCity verify property listings?',
      a: 'OoruToCity Trust tracks six distinct checks: owner identity, ownership or rental authorization, exact locality coordinates, rent and deposit terms, recent room media, and current availability. We display the exact checks completed and never claim a property is guaranteed.',
    },
    {
      q: 'Is my phone number or exact door address shown publicly?',
      a: 'No. Private door numbers remain hidden unless the owner permits sharing or confirms a property visit request. Roommate phone numbers and emails are never displayed publicly.',
    },
    {
      q: 'What if I am moving from a smaller town and do not know the city yet?',
      a: 'Use Explore Cities to check real transit corridors, colleges, IT parks, and essential facilities, then start your First 30 Days Settlement Passport and True Move-in Cost Calculator before paying any advance.',
    },
    {
      q: 'Can owners list independent houses, single rooms, or PGs without brokers?',
      a: 'Yes. House owners can register directly, upload photos and walkthrough videos, preview listings, manage visit requests, and update availability between Available and Occupied.',
    },
  ];

  return (
    <div className="bg-slate-50 dark:bg-slate-950">
      {/* HERO SECTION */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-teal-700 dark:text-teal-400 mb-3">
                OoruToCity · India-Wide Rental &amp; Settlement Platform
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1] text-balance">
                Your New City. Your New Home. Your New Beginning.
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Find affordable homes, trusted owners, compatible roommates and everything you need to settle into a new city.
              </p>

              {/* Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchSubmit({ q: searchQuery, city: selectedCity, maxRent, propertyType });
                }}
                className="mt-7 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6 relative">
                    <label htmlFor="hero-location-search" className="sr-only">
                      Search city, locality, PIN code, college or IT park
                    </label>
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3.5" />
                    <input
                      id="hero-location-search"
                      type="text"
                      value={searchQuery}
                      onFocus={() => setShowHints(true)}
                      onBlur={() => setTimeout(() => setShowHints(false), 180)}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Locality, PIN code, college, or IT park..."
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-teal-600"
                    />
                    {showHints && (hints.locations.length > 0 || hints.localities.length > 0) && (
                      <div className="absolute left-0 right-0 mt-1 z-30 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-60 overflow-y-auto text-sm">
                        {hints.localities.map((l, idx) => (
                          <button
                            key={`loc-${idx}`}
                            type="button"
                            onMouseDown={() => {
                              setSearchQuery(l.locality);
                              setSelectedCity(l.city);
                              setShowHints(false);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                          >
                            <span className="font-medium text-slate-900 dark:text-slate-100">{l.locality}</span>
                            <span className="text-xs text-slate-500">{l.city} · {l.pin_code}</span>
                          </button>
                        ))}
                        {hints.locations.map((h) => (
                          <button
                            key={`hub-${h.id}`}
                            type="button"
                            onMouseDown={() => {
                              setShowHints(false);
                              onSearchSubmit({
                                q: '',
                                city: h.city,
                                maxRent,
                                propertyType,
                                lat: h.latitude,
                                lng: h.longitude,
                              });
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                          >
                            <span className="text-slate-800 dark:text-slate-200">{h.name}</span>
                            <span className="text-xs text-teal-600 dark:text-teal-400">{h.city}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <select
                      aria-label="Select City"
                      value={selectedCity}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="All">All Indian Cities</option>
                      {cities.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <select
                      aria-label="Maximum Monthly Rent"
                      value={maxRent}
                      onChange={(e) => setMaxRent(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Max Rent (Any)</option>
                      <option value="8000">Up to ₹8,000</option>
                      <option value="12000">Up to ₹12,000</option>
                      <option value="18000">Up to ₹18,000</option>
                      <option value="25000">Up to ₹25,000</option>
                      <option value="40000">Up to ₹40,000</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label="Property Type"
                      value={propertyType}
                      onChange={(e) => setPropertyType(e.target.value)}
                      className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                    >
                      <option value="All">All Property Types</option>
                      {PROPERTY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleUseCurrentLocation}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-teal-600 transition-colors"
                    >
                      <Navigation className="h-3.5 w-3.5 text-teal-600" />
                      <span>Use My Current Location</span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-500 transition-colors whitespace-nowrap"
                  >
                    <Search className="h-4 w-4" />
                    <span>Search Homes</span>
                  </button>
                </div>
                {geoStatus && <p className="text-xs text-amber-700 dark:text-amber-400">{geoStatus}</p>}
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('search')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 dark:bg-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors"
                >
                  <span>Find a Home</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('add-property')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                >
                  <span>List Your Property</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('ai-match')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Work-to-Home Match</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-72 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900">
                <img
                  src="/src/assets/images/hero_indian_city_home_1797339483352.jpg"
                  alt="Modern Indian apartment balcony overlooking urban greenery"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-5 text-white">
                  <div className="text-xs font-medium text-teal-300">Direct Owner Listings · Zero Hidden Brokerage</div>
                  <div className="mt-1 font-display text-lg font-bold">
                    From small-town beginnings to confident city living
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Live Database KPI Strip */}
          <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-8 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="font-mono-nums text-2xl font-bold text-slate-900 dark:text-white">{stats.totalProperties}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Active Database Listings</div>
            </div>
            <div>
              <div className="font-mono-nums text-2xl font-bold text-teal-600 dark:text-teal-400">{stats.verifiedProperties}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">OoruToCity Verified Homes</div>
            </div>
            <div>
              <div className="font-mono-nums text-2xl font-bold text-slate-900 dark:text-white">{stats.totalCities}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Indian Cities Covered</div>
            </div>
            <div>
              <div className="font-mono-nums text-2xl font-bold text-slate-900 dark:text-white">{stats.totalRoommates}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Roommate Profiles</div>
            </div>
          </div>
        </div>
      </section>

      {/* POPULAR CITIES IN INDIA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Popular Cities in India</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Explore real listing availability, average rents, transit corridors, and colleges.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('cities')}
            className="text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
          >
            <span>Explore all {cities.length} cities</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {cities.slice(0, 10).map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => onSearchSubmit({ q: '', city: city.name, maxRent: '', propertyType: 'All' })}
              className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600 dark:hover:border-teal-500 transition-colors"
            >
              <div className="font-display text-base font-bold text-slate-900 dark:text-white">{city.name}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{city.state}</div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono-nums">
                <span className="text-slate-700 dark:text-slate-300">{city.available_count} homes</span>
                <span className="text-teal-700 dark:text-teal-400 font-semibold">
                  {city.avg_rent ? `Avg ${formatINR(city.avg_rent)}` : 'New hub'}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* RECENTLY ADDED & VERIFIED PROPERTIES */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-14 space-y-12">
        <div>
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Recently Added Homes</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Fresh accommodation listings directly from property owners.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline"
            >
              Browse all
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {recentProperties.map((p) => (
              <PropertyCard key={p.id} property={p} onOpen={onOpenProperty} onToggleFavourite={onToggleFavourite} />
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Affordable Homes Near Key Hubs</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Budget-friendly single rooms, PGs, and studio flats sorted by lowest rent.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map-search')}
              className="text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline"
            >
              Open Map Search
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {affordableProperties.map((p) => (
              <PropertyCard key={`aff-${p.id}`} property={p} onOpen={onOpenProperty} onToggleFavourite={onToggleFavourite} />
            ))}
          </div>
        </div>

        {verifiedProperties.length > 0 && (
          <div>
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">OoruToCity Trust Verified Listings</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Listings where all six identity, location, rent, media, and availability checks are logged.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {verifiedProperties.map((p) => (
                <PropertyCard key={`ver-${p.id}`} property={p} onOpen={onOpenProperty} onToggleFavourite={onToggleFavourite} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* MOVING TO A NEW CITY & SETTLEMENT TOOLS */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white text-balance">
                Moving to a New City? Start Here.
              </h2>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Relocating from your hometown involves more than picking a room. Plan your true first-month budget, connect with compatible roommates, and follow your personalized First 30 Days checklist.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('cost-calculator')}
                  className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:border-teal-600 transition-colors"
                >
                  <Calculator className="h-5 w-5 text-teal-600 mb-2" />
                  <div className="font-display font-semibold text-slate-900 dark:text-white">True Move-in Cost Calculator</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Compare rent, deposits, utilities, and shifting costs across up to 3 homes.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('settlement')}
                  className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:border-teal-600 transition-colors"
                >
                  <Compass className="h-5 w-5 text-teal-600 mb-2" />
                  <div className="font-display font-semibold text-slate-900 dark:text-white">My First 30 Days Passport</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Track Before Moving, First Week, and First Month settlement tasks.
                  </p>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[16/9] bg-slate-200 dark:bg-slate-800">
                <img
                  src="/src/assets/images/city_skyline_india_1797339484545.jpg"
                  alt="Indian city metro transit corridor and residential towers"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMPATIBLE ROOMMATES PREVIEW */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Find Compatible Roommates</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Privacy-first matching by city, budget, food preference, and daily routine.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('roommates')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline"
          >
            <Users className="h-4 w-4" />
            <span>Open Roommate Finder</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {roommatesPreview.map((mate) => (
            <div
              key={mate.id}
              className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{mate.preferred_city} · {mate.preferred_locality}</span>
                  <span className="font-mono-nums font-semibold text-teal-700 dark:text-teal-400">
                    {mate.match_percentage}% Match
                  </span>
                </div>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {mate.display_name} <span className="text-sm font-normal text-slate-500">({mate.age_range})</span>
                </h3>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                  {mate.occupation_status} · {mate.food_preference}
                </p>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 line-clamp-3">{mate.bio}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono-nums font-semibold text-slate-800 dark:text-slate-200">
                  {formatINR(mate.budget_min)} – {formatINR(mate.budget_max)}/mo
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('roommates')}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Connect
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW OORUTOCITY WORKS + TESTIMONIALS */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 space-y-14">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-6">How OoruToCity Works</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: '01. Search by Hub & Budget',
                  text: 'Filter verified rentals near your IT park, university, metro station, or PIN code on an interactive OpenStreetMap.',
                },
                {
                  step: '02. Inspect Trust & True Cost',
                  text: 'Review the exact six-point OoruToCity Trust audit log and calculate your real deposit, utilities, and first-month spend.',
                },
                {
                  step: '03. Visit, Connect & Settle',
                  text: 'Schedule property visits directly with owners, match with compatible roommates, and track your First 30 Days checklist.',
                },
              ].map((item) => (
                <div key={item.step} className="p-6 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{item.step}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-6">Stories from Relocators</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  name: 'Karthik Gowda',
                  role: 'Junior Backend Engineer, relocated from Hassan to Bengaluru',
                  quote:
                    'Before OoruToCity, I spent three weekends visiting overpriced broker flats. Using the commute radius filter and Move-in Cost Calculator, I found a verified studio 900m from Silk Board and kept my deposit within ₹30,000.',
                },
                {
                  name: 'Meera Deshpande',
                  role: 'M.Sc. Student, relocated from Satara to Pune',
                  quote:
                    'My parents were anxious about safety and hidden PG rules. Being able to view the exact owner verification checks and match with a quiet, vegetarian roommate made my first week in Shivajinagar smooth.',
                },
                {
                  name: 'Suresh Babu',
                  role: 'Independent House Owner, Adyar, Chennai',
                  quote:
                    'Listing my ground-floor portion took ten minutes. I receive structured visit requests with move-in dates instead of random spam calls, and my exact door address stays private until I confirm a visit.',
                },
              ].map((t) => (
                <div key={t.name} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">“{t.quote}”</p>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-white">{t.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{t.role}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex items-center gap-2 mb-6">
          <ShieldCheck className="h-5 w-5 text-teal-600" />
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Frequently Asked Questions</h2>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q} className="p-5">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left font-display font-semibold text-slate-900 dark:text-white"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{faq.a}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
