import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Map as MapIcon,
  List,
  Navigation,
  SlidersHorizontal,
  ExternalLink,
  X,
} from 'lucide-react';
import type { CityInfo, LocationHint, Property } from '../types';
import { apiFetch, formatINR, INDIAN_STATES, PROPERTY_TYPES } from '../lib/api';
import { PropertyCard } from '../components/PropertyCard';
import { PropertyMap } from '../components/PropertyMap';

interface SearchAndMapPageProps {
  cities: CityInfo[];
  initialFilters?: {
    q?: string;
    city?: string;
    maxRent?: string;
    propertyType?: string;
    lat?: number;
    lng?: number;
  };
  defaultView?: 'list' | 'split' | 'map';
  onOpenProperty: (id: number) => void;
  onToggleFavourite: (id: number) => void;
  onAddToCalculator: (property: Property) => void;
}

export const SearchAndMapPage: React.FC<SearchAndMapPageProps> = ({
  cities,
  initialFilters,
  defaultView = 'split',
  onOpenProperty,
  onToggleFavourite,
  onAddToCalculator,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'split' | 'map'>(defaultView);
  const [q, setQ] = useState(initialFilters?.q ?? '');
  const [stateFilter, setStateFilter] = useState('All');
  const [city, setCity] = useState(initialFilters?.city ?? 'All');
  const [locality, setLocality] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [propertyType, setPropertyType] = useState(initialFilters?.propertyType ?? 'All');
  const [minRent, setMinRent] = useState('');
  const [maxRent, setMaxRent] = useState(initialFilters?.maxRent ?? '');
  const [bedrooms, setBedrooms] = useState('All');
  const [furnishing, setFurnishing] = useState('All');
  const [tenantPref, setTenantPref] = useState('All');
  const [genderPref, setGenderPref] = useState('All');
  const [verificationStatus, setVerificationStatus] = useState('All');
  const [nearCategory, setNearCategory] = useState('All');
  const [radiusKm, setRadiusKm] = useState('10');
  const [foodAvailable, setFoodAvailable] = useState(false);
  const [parking, setParking] = useState(false);
  const [wifi, setWifi] = useState(false);
  const [availableFrom, setAvailableFrom] = useState('');
  const [sort, setSort] = useState('relevance');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [userCoords, setUserCoords] = useState<[number, number] | null>(
    initialFilters?.lat && initialFilters?.lng ? [initialFilters.lat, initialFilters.lng] : null
  );
  const [boundsFilter, setBoundsFilter] = useState<string>('');
  const [searchByMapBounds, setSearchByMapBounds] = useState(false);

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [hints, setHints] = useState<LocationHint[]>([]);

  useEffect(() => {
    setViewMode(defaultView);
  }, [defaultView]);

  useEffect(() => {
    if (initialFilters?.city) setCity(initialFilters.city);
    if (initialFilters?.q !== undefined) setQ(initialFilters.q);
    if (initialFilters?.maxRent !== undefined) setMaxRent(initialFilters.maxRent);
    if (initialFilters?.propertyType) setPropertyType(initialFilters.propertyType);
    if (initialFilters?.lat && initialFilters?.lng) {
      setUserCoords([initialFilters.lat, initialFilters.lng]);
      setSort('distance');
    }
  }, [initialFilters]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHints([]);
      return;
    }
    const t = setTimeout(() => {
      apiFetch<{ locations: LocationHint[] }>(`/api/locations/search?q=${encodeURIComponent(q.trim())}`)
        .then((res) => setHints(res.locations))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (stateFilter !== 'All') params.set('state', stateFilter);
      if (city !== 'All') params.set('city', city);
      if (locality.trim()) params.set('locality', locality.trim());
      if (pinCode.trim()) params.set('pinCode', pinCode.trim());
      if (propertyType !== 'All') params.set('propertyType', propertyType);
      if (minRent) params.set('minRent', minRent);
      if (maxRent) params.set('maxRent', maxRent);
      if (bedrooms !== 'All') params.set('bedrooms', bedrooms);
      if (furnishing !== 'All') params.set('furnishing', furnishing);
      if (tenantPref !== 'All') params.set('tenantPref', tenantPref);
      if (genderPref !== 'All') params.set('genderPref', genderPref);
      if (verificationStatus !== 'All') params.set('verificationStatus', verificationStatus);
      if (nearCategory !== 'All') params.set('nearCategory', nearCategory);
      if (foodAvailable) params.set('foodAvailable', '1');
      if (parking) params.set('parking', '1');
      if (wifi) params.set('wifi', '1');
      if (availableFrom) params.set('availableFrom', availableFrom);
      params.set('sort', sort);

      if (userCoords) {
        params.set('lat', String(userCoords[0]));
        params.set('lng', String(userCoords[1]));
        params.set('radiusKm', radiusKm);
      }
      if (searchByMapBounds && boundsFilter) {
        params.set('bounds', boundsFilter);
      }

      const data = await apiFetch<{ properties: Property[] }>(`/api/properties?${params.toString()}`);
      setProperties(data.properties);
      if (data.properties.length > 0 && !selectedProperty) {
        setSelectedProperty(data.properties[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load properties.');
    } finally {
      setLoading(false);
    }
  }, [
    q,
    stateFilter,
    city,
    locality,
    pinCode,
    propertyType,
    minRent,
    maxRent,
    bedrooms,
    furnishing,
    tenantPref,
    genderPref,
    verificationStatus,
    nearCategory,
    radiusKm,
    foodAvailable,
    parking,
    wifi,
    availableFrom,
    sort,
    userCoords,
    searchByMapBounds,
    boundsFilter,
  ]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is unavailable in this browser.');
      return;
    }
    const ok = window.confirm('Allow OoruToCity to use your current GPS coordinates to filter nearby homes?');
    if (!ok) return;
    setGeoMessage('Locating...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMessage(null);
        setUserCoords([pos.coords.latitude, pos.coords.longitude]);
        setCity('All');
        setSort('distance');
      },
      () => {
        setGeoMessage('Location permission denied. Select a city or landmark instead.');
      },
      { timeout: 8000 }
    );
  };

  const resetFilters = () => {
    setQ('');
    setStateFilter('All');
    setCity('All');
    setLocality('');
    setPinCode('');
    setPropertyType('All');
    setMinRent('');
    setMaxRent('');
    setBedrooms('All');
    setFurnishing('All');
    setTenantPref('All');
    setGenderPref('All');
    setVerificationStatus('All');
    setNearCategory('All');
    setFoodAvailable(false);
    setParking(false);
    setWifi(false);
    setAvailableFrom('');
    setUserCoords(null);
    setSearchByMapBounds(false);
    setSort('relevance');
  };

  // Compute map center dynamically
  const selectedCityObj = cities.find((c) => c.name.toLowerCase() === city.toLowerCase());
  const mapCenter: [number, number] = userCoords
    ? userCoords
    : selectedProperty
      ? [selectedProperty.latitude, selectedProperty.longitude]
      : selectedCityObj
        ? [selectedCityObj.latitude, selectedCityObj.longitude]
        : properties.length > 0
          ? [properties[0].latitude, properties[0].longitude]
          : [17.385, 78.4867];

  const mapZoom = userCoords ? 12 : city !== 'All' ? 12 : properties.length === 1 ? 13 : 5;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Find Your Home Across India
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Search by city, locality, PIN code, college, IT park, or GPS radius on an interactive OpenStreetMap.
          </p>
        </div>

        {/* View switcher */}
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              viewMode === 'list'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              viewMode === 'split'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <span>Split View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              viewMode === 'map'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>Map</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search locality, landmark, IT park, PIN..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            {hints.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 z-30 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-48 overflow-y-auto text-xs">
                {hints.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setUserCoords([h.latitude, h.longitude]);
                      setCity(h.city);
                      setQ(h.name);
                      setHints([]);
                      setSort('distance');
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                  >
                    <span className="font-medium text-slate-900 dark:text-slate-100">{h.name}</span>
                    <span className="text-teal-600 dark:text-teal-400">{h.city}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <select
            aria-label="City"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setUserCoords(null);
            }}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="All">All Cities</option>
            {cities.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Property Type"
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="All">All Types</option>
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <input
            type="number"
            value={maxRent}
            onChange={(e) => setMaxRent(e.target.value)}
            placeholder="Max Rent (₹)"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-nums"
          />

          <select
            aria-label="Sort by"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="lowest_rent">Sort: Lowest Rent</option>
            <option value="newest">Sort: Newest</option>
            <option value="distance">Sort: Distance</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:border-teal-600 text-slate-700 dark:text-slate-200"
            >
              <Navigation className="h-3.5 w-3.5 text-teal-600" />
              <span>Use My Current Location</span>
            </button>

            <select
              aria-label="Distance Radius"
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200"
            >
              <option value="1">Within 1 km</option>
              <option value="3">Within 3 km</option>
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="20">Within 20 km</option>
            </select>

            <select
              aria-label="Near Hub Category"
              value={nearCategory}
              onChange={(e) => setNearCategory(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200"
            >
              <option value="All">Near Any Landmark</option>
              <option value="it_park">Near IT Parks</option>
              <option value="college">Near Colleges</option>
              <option value="university">Near Universities</option>
              <option value="metro">Near Metro Stations</option>
              <option value="bus">Near Bus Stations</option>
              <option value="railway">Near Railway Stations</option>
              <option value="hospital">Near Hospitals</option>
              <option value="market">Near Markets</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{showAdvanced ? 'Hide Filters' : 'More Filters'}</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {userCoords && (
              <button
                type="button"
                onClick={() => setUserCoords(null)}
                className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear GPS Pin</span>
              </button>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-white underline"
            >
              Reset All
            </button>
          </div>
        </div>

        {geoMessage && <p className="text-xs text-amber-700 dark:text-amber-400">{geoMessage}</p>}

        {showAdvanced && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <select
              aria-label="State"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="All">All States</option>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              placeholder="Locality (e.g. Madhapur)"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />

            <input
              type="text"
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value)}
              placeholder="PIN Code (e.g. 560076)"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
            />

            <input
              type="number"
              value={minRent}
              onChange={(e) => setMinRent(e.target.value)}
              placeholder="Min Rent (₹)"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
            />

            <select
              aria-label="Bedrooms"
              value={bedrooms}
              onChange={(e) => setBedrooms(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="All">Any Bedrooms</option>
              <option value="1">1+ Bedroom / Studio</option>
              <option value="2">2+ Bedrooms</option>
              <option value="3">3+ Bedrooms</option>
            </select>

            <select
              aria-label="Furnishing"
              value={furnishing}
              onChange={(e) => setFurnishing(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="All">Any Furnishing</option>
              <option value="Fully Furnished">Fully Furnished</option>
              <option value="Semi-Furnished">Semi-Furnished</option>
              <option value="Unfurnished">Unfurnished</option>
            </select>

            <select
              aria-label="Tenant Preference"
              value={tenantPref}
              onChange={(e) => setTenantPref(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="All">Families or Individuals</option>
              <option value="Families">Family Accommodation</option>
              <option value="Students">Students</option>
              <option value="Working">Working Professionals</option>
            </select>

            <select
              aria-label="Gender Preference"
              value={genderPref}
              onChange={(e) => setGenderPref(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="All">Any Gender Preference</option>
              <option value="Any">Any</option>
              <option value="Women Only">Women Only</option>
              <option value="Men Only">Men Only</option>
            </select>

            <select
              aria-label="Verification Status"
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="All">Any Verification Status</option>
              <option value="verified">OoruToCity Verified Only</option>
              <option value="availability_confirmed">Availability Confirmed</option>
              <option value="location_reviewed">Location Reviewed</option>
            </select>

            <input
              type="date"
              aria-label="Available By Date"
              value={availableFrom}
              onChange={(e) => setAvailableFrom(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />

            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 cursor-pointer">
              <input type="checkbox" checked={foodAvailable} onChange={(e) => setFoodAvailable(e.target.checked)} />
              <span>Food / Kitchen</span>
            </label>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={parking} onChange={(e) => setParking(e.target.checked)} />
                <span>Parking</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={wifi} onChange={(e) => setWifi(e.target.checked)} />
                <span>Wi-Fi</span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-sm">
        <div className="font-medium text-slate-700 dark:text-slate-300 font-mono-nums">
          {loading ? 'Searching listings...' : `${properties.length} properties found`}
        </div>
        {viewMode !== 'list' && (
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={searchByMapBounds}
              onChange={(e) => setSearchByMapBounds(e.target.checked)}
            />
            <span>Filter results automatically as I pan/zoom the map</span>
          </label>
        )}
      </div>

      {error && (
        <div className="p-4 mb-6 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Results Grid + Map */}
      {!loading && properties.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No matching properties found
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Try increasing your rent ceiling, widening the commute radius, or clearing some filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-500"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className={viewMode === 'split' ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'space-y-6'}>
          {viewMode !== 'map' && (
            <div className={viewMode === 'split' ? 'lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-5' : 'grid grid-cols-1 md:grid-cols-3 gap-6'}>
              {properties.map((p) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  onOpen={onOpenProperty}
                  onToggleFavourite={onToggleFavourite}
                  onCompare={onAddToCalculator}
                />
              ))}
            </div>
          )}

          {viewMode !== 'list' && (
            <div className={viewMode === 'split' ? 'lg:col-span-5 lg:sticky lg:top-20 space-y-4' : 'space-y-4'}>
              <PropertyMap
                properties={properties}
                center={mapCenter}
                zoom={mapZoom}
                heightClass={viewMode === 'map' ? 'h-[560px]' : 'h-[480px]'}
                selectedPropertyId={selectedProperty?.id ?? null}
                onSelectProperty={(p) => setSelectedProperty(p)}
                onBoundsChange={(b) => setBoundsFilter(b)}
                userCoords={userCoords}
              />

              {selectedProperty && (
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-teal-700 dark:text-teal-400 font-medium">
                      Selected on Map · {selectedProperty.locality}, {selectedProperty.city}
                    </div>
                    <div className="font-display font-bold text-slate-900 dark:text-white truncate">
                      {selectedProperty.title}
                    </div>
                    <div className="font-mono-nums text-sm font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                      {formatINR(selectedProperty.monthly_rent)}/mo · Deposit {formatINR(selectedProperty.security_deposit)}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenProperty(selectedProperty.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-teal-600 rounded-lg whitespace-nowrap"
                    >
                      Open Details
                    </button>
                    <a
                      href={`https://www.openstreetmap.org/directions?to=${selectedProperty.latitude},${selectedProperty.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg whitespace-nowrap"
                    >
                      <span>Directions</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
