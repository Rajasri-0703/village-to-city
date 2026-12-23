import React, { useState } from 'react';
import { Upload, Eye, CheckCircle2 } from 'lucide-react';
import type { CityInfo, PageId, User } from '../types';
import { apiFetch, formatINR, INDIAN_STATES, PROPERTY_TYPES } from '../lib/api';
import { PropertyMap } from '../components/PropertyMap';

interface AddPropertyPageProps {
  user: User | null;
  cities: CityInfo[];
  onNavigate: (page: PageId) => void;
  onPropertyCreated: (id: number) => void;
}

export const AddPropertyPage: React.FC<AddPropertyPageProps> = ({
  user,
  cities,
  onNavigate,
  onPropertyCreated,
}) => {
  const [title, setTitle] = useState('');
  const [propertyType, setPropertyType] = useState('Studio Apartment');
  const [state, setState] = useState('Karnataka');
  const [city, setCity] = useState('Bengaluru');
  const [locality, setLocality] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [landmark, setLandmark] = useState('');
  const [exactAddressPrivate, setExactAddressPrivate] = useState('');
  const [shareExactAddress, setShareExactAddress] = useState(false);
  const [latitude, setLatitude] = useState(12.9716);
  const [longitude, setLongitude] = useState(77.5946);
  const [monthlyRent, setMonthlyRent] = useState('12000');
  const [securityDeposit, setSecurityDeposit] = useState('30000');
  const [maintenanceCharges, setMaintenanceCharges] = useState('500');
  const [electricityEstimate, setElectricityEstimate] = useState('1000');
  const [waterCharges, setWaterCharges] = useState('250');
  const [internetEstimate, setInternetEstimate] = useState('600');
  const [availableFrom, setAvailableFrom] = useState('2026-12-25');
  const [bedrooms, setBedrooms] = useState('1');
  const [bathrooms, setBathrooms] = useState('1');
  const [furnishingStatus, setFurnishingStatus] = useState('Semi-Furnished');
  const [waterAvailability, setWaterAvailability] = useState('24x7 Corporation + Borewell');
  const [electricityDetails, setElectricityDetails] = useState('Separate meter, standard state tariff');
  const [parking, setParking] = useState(true);
  const [wifi, setWifi] = useState(true);
  const [foodAvailability, setFoodAvailability] = useState('Self-Cooking Kitchen');
  const [genderPreference, setGenderPreference] = useState('Any');
  const [tenantPreference, setTenantPreference] = useState('Students & Working Professionals');
  const [restrictions, setRestrictions] = useState('Standard society rules apply');
  const [description, setDescription] = useState('');
  const [ownerContactName, setOwnerContactName] = useState(user?.full_name ?? '');
  const [ownerContactPhone, setOwnerContactPhone] = useState(user?.phone ?? '');
  const [submitForVerification, setSubmitForVerification] = useState(true);

  const [images, setImages] = useState<Array<{ url: string; caption: string }>>([]);
  const [videos, setVideos] = useState<Array<{ url: string; videoType: string; title: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user || (user.role !== 'owner' && user.role !== 'admin')) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          House Owner Account Required
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          To protect tenants from fake listings, only registered House Owners (or Admins) can publish properties. Create a free Owner account in seconds.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="px-5 py-2.5 text-sm font-semibold bg-teal-600 text-white rounded-lg"
          >
            Register as House Owner
          </button>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-5 py-2.5 text-sm font-semibold border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleCitySelect = (nextCity: string) => {
    setCity(nextCity);
    const match = cities.find((c) => c.name === nextCity);
    if (match) {
      setState(match.state);
      setLatitude(match.latitude);
      setLongitude(match.longitude);
    }
  };

  const handleFileUpload = async (files: FileList | null, kind: 'image' | 'video', videoType = 'walkthrough') => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append('files', f));
      const res = await apiFetch<{ files: Array<{ url: string; mediaType: 'image' | 'video'; originalName: string }> }>(
        '/api/upload',
        { method: 'POST', body: formData }
      );
      if (kind === 'image') {
        const imgs = res.files.filter((f) => f.mediaType === 'image').map((f) => ({ url: f.url, caption: f.originalName }));
        setImages((prev) => [...prev, ...imgs]);
      } else {
        const vids = res.files
          .filter((f) => f.mediaType === 'video')
          .map((f) => ({ url: f.url, videoType, title: f.originalName }));
        setVideos((prev) => [...prev, ...vids]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ id: number }>('/api/properties', {
        method: 'POST',
        body: JSON.stringify({
          title,
          propertyType,
          state,
          city,
          locality,
          pinCode,
          landmark,
          exactAddressPrivate,
          shareExactAddress,
          latitude,
          longitude,
          monthlyRent: Number(monthlyRent),
          securityDeposit: Number(securityDeposit),
          maintenanceCharges: Number(maintenanceCharges),
          electricityEstimate: Number(electricityEstimate),
          waterCharges: Number(waterCharges),
          internetEstimate: Number(internetEstimate),
          availableFrom,
          bedrooms: Number(bedrooms),
          bathrooms: Number(bathrooms),
          furnishingStatus,
          waterAvailability,
          electricityDetails,
          parking,
          wifi,
          foodAvailability,
          genderPreference,
          tenantPreference,
          restrictions,
          description,
          ownerContactName,
          ownerContactPhone,
          submitForVerification,
          images,
          videos,
        }),
      });
      onPropertyCreated(res.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            List Your Property on OoruToCity
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Connect directly with students, working professionals, and families relocating across India.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewMode((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <Eye className="h-4 w-4 text-teal-600" />
          <span>{previewMode ? 'Back to Edit' : 'Preview Listing'}</span>
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {previewMode ? (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
          <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">Listing Preview Before Publishing</div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{title || 'Untitled Listing'}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {propertyType} · {locality}, {city}, {state} ({pinCode}) · {furnishingStatus}
          </p>
          <div className="font-mono-nums text-2xl font-bold text-slate-900 dark:text-white">
            {formatINR(Number(monthlyRent))}/month · Deposit {formatINR(Number(securityDeposit))}
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300">{description}</p>
          {images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {images.map((img, i) => (
                <img key={i} src={img.url} alt={img.caption} className="h-36 w-full object-cover rounded-lg border" />
              ))}
            </div>
          )}
          <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={submitting}
              onClick={handlePublish}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-500 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{submitting ? 'Publishing...' : 'Confirm & Publish Property'}</span>
            </button>
            <button type="button" onClick={() => setPreviewMode(false)} className="px-4 py-2.5 text-sm border rounded-lg">
              Edit Details
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handlePublish();
          }}
          className="space-y-8"
        >
          {/* Basic Details */}
          <section className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">01. Property &amp; Location Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Property Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Bright 1BHK Flat Near Electronic City Metro"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Property Type</label>
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => handleCitySelect(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">State</label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Locality</label>
                <input
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g., HSR Layout"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">PIN Code</label>
                <input
                  type="text"
                  required
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="e.g., 560102"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nearest Landmark / Hub</label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g., Silk Board Metro (600m)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Exact Private Door / Street Address (kept private unless you confirm visits)
                </label>
                <input
                  type="text"
                  value={exactAddressPrivate}
                  onChange={(e) => setExactAddressPrivate(e.target.value)}
                  placeholder="Door No, Floor, Cross Road..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input type="checkbox" checked={shareExactAddress} onChange={(e) => setShareExactAddress(e.target.checked)} />
                  <span>Allow public display of exact address (default off for owner privacy)</span>
                </label>
              </div>

              <div className="sm:col-span-2 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>Click anywhere on the map to pin exact property area:</span>
                  <span className="font-mono-nums">
                    {latitude}, {longitude}
                  </span>
                </div>
                <PropertyMap
                  properties={[]}
                  center={[latitude, longitude]}
                  zoom={12}
                  heightClass="h-[260px]"
                  pickerMode
                  onPickLocation={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                  }}
                />
              </div>
            </div>
          </section>

          {/* Pricing & Utilities */}
          <section className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">02. Rent, Deposit &amp; Specifications</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Monthly Rent (₹)</label>
                <input
                  type="number"
                  required
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Security Deposit (₹)</label>
                <input
                  type="number"
                  required
                  value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Maintenance Charges (₹/mo)</label>
                <input
                  type="number"
                  value={maintenanceCharges}
                  onChange={(e) => setMaintenanceCharges(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Available From</label>
                <input
                  type="date"
                  required
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Bedrooms</label>
                <input
                  type="number"
                  min={0}
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Bathrooms</label>
                <input
                  type="number"
                  min={1}
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Furnishing Status</label>
                <select
                  value={furnishingStatus}
                  onChange={(e) => setFurnishingStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option>Unfurnished</option>
                  <option>Semi-Furnished</option>
                  <option>Fully Furnished</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Water Availability</label>
                <input
                  type="text"
                  value={waterAvailability}
                  onChange={(e) => setWaterAvailability(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Electricity Details</label>
                <input
                  type="text"
                  value={electricityDetails}
                  onChange={(e) => setElectricityDetails(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Food Availability</label>
                <input
                  type="text"
                  value={foodAvailability}
                  onChange={(e) => setFoodAvailability(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tenant Preference</label>
                <input
                  type="text"
                  value={tenantPreference}
                  onChange={(e) => setTenantPreference(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Gender Preference</label>
                <select
                  value={genderPreference}
                  onChange={(e) => setGenderPreference(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option>Any</option>
                  <option>Women Only</option>
                  <option>Men Only</option>
                </select>
              </div>

              <div className="sm:col-span-3 flex flex-wrap gap-6 pt-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={parking} onChange={(e) => setParking(e.target.checked)} />
                  <span>Two/Four-Wheeler Parking Available</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={wifi} onChange={(e) => setWifi(e.target.checked)} />
                  <span>Wi-Fi Included / Broadband Ready</span>
                </label>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Restrictions (if any)</label>
                <input
                  type="text"
                  value={restrictions}
                  onChange={(e) => setRestrictions(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Property Description</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe natural light, commute access, nearby groceries/clinics, and suitability for newcomers..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Owner Contact Name</label>
                <input
                  type="text"
                  required
                  value={ownerContactName}
                  onChange={(e) => setOwnerContactName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Owner Contact Phone</label>
                <input
                  type="text"
                  required
                  value={ownerContactPhone}
                  onChange={(e) => setOwnerContactPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Estimated Monthly Utilities (Elec / Water / Net)</label>
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" value={electricityEstimate} onChange={(e) => setElectricityEstimate(e.target.value)} placeholder="Elec" className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums text-xs" />
                  <input type="number" value={waterCharges} onChange={(e) => setWaterCharges(e.target.value)} placeholder="Water" className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums text-xs" />
                  <input type="number" value={internetEstimate} onChange={(e) => setInternetEstimate(e.target.value)} placeholder="Net" className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums text-xs" />
                </div>
              </div>
            </div>
          </section>

          {/* Media Upload */}
          <section className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">03. Photos &amp; Walkthrough Videos</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <label className="flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 cursor-pointer hover:border-teal-600">
                <Upload className="h-6 w-6 text-teal-600 mb-2" />
                <span className="font-semibold text-slate-900 dark:text-white">Upload Room &amp; Amenities Photos</span>
                <span className="text-xs text-slate-500 mt-1">JPG, PNG, WebP (Max 5 MB each)</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleFileUpload(e.target.files, 'image')}
                  className="hidden"
                />
              </label>

              <label className="flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 cursor-pointer hover:border-teal-600">
                <Upload className="h-6 w-6 text-teal-600 mb-2" />
                <span className="font-semibold text-slate-900 dark:text-white">Upload Walkthrough / Room Video</span>
                <span className="text-xs text-slate-500 mt-1">MP4 or WebM (Max 25 MB)</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => handleFileUpload(e.target.files, 'video', 'walkthrough')}
                  className="hidden"
                />
              </label>
            </div>

            {uploading && <p className="text-xs text-teal-600">Uploading files securely...</p>}

            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {images.map((img, i) => (
                  <div key={i} className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img src={img.url} alt={img.caption} className="h-24 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 px-1.5 py-0.5 text-[10px] bg-slate-900/80 text-white rounded"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {videos.length > 0 && (
              <div className="space-y-2">
                {videos.map((v, i) => (
                  <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border text-xs">
                    <span>{v.title} ({v.videoType})</span>
                    <button type="button" onClick={() => setVideos((prev) => prev.filter((_, idx) => idx !== i))} className="text-rose-600">
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={submitForVerification}
                onChange={(e) => setSubmitForVerification(e.target.checked)}
              />
              <span>Submit property immediately to OoruToCity Trust Verification queue</span>
            </label>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-4">
            <button
              type="button"
              onClick={() => setPreviewMode(true)}
              className="px-5 py-2.5 text-sm font-semibold border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Preview Before Publishing
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-500 disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Property Listing'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
