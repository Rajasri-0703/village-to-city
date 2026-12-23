import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Heart,
  ShieldCheck,
  ShieldAlert,
  MapPin,
  ExternalLink,
  Check,
  X,
  Calendar,
  Flag,
  Calculator,
} from 'lucide-react';
import type { PageId, Property, User } from '../types';
import { apiFetch, formatINR, VERIFICATION_LABELS } from '../lib/api';
import { PropertyMap } from '../components/PropertyMap';

interface PropertyDetailsPageProps {
  propertyId: number;
  user: User | null;
  onBack: () => void;
  onNavigate: (page: PageId) => void;
  onToggleFavourite: (id: number) => void;
  onAddToCalculator: (property: Property) => void;
}

interface VerificationRecord {
  status: string;
  identity_checked: number;
  ownership_checked: number;
  location_checked: number;
  rent_deposit_checked: number;
  media_checked: number;
  availability_checked: number;
  notes: string;
  reviewed_at: string | null;
}

export const PropertyDetailsPage: React.FC<PropertyDetailsPageProps> = ({
  propertyId,
  user,
  onBack,
  onNavigate,
  onToggleFavourite,
  onAddToCalculator,
}) => {
  const [property, setProperty] = useState<Property | null>(null);
  const [images, setImages] = useState<Array<{ id: number; url: string; caption: string }>>([]);
  const [videos, setVideos] = useState<Array<{ id: number; url: string; video_type: string; title: string }>>([]);
  const [verification, setVerification] = useState<VerificationRecord | null>(null);
  const [reviews, setReviews] = useState<Array<{ id: number; author_name: string; rating: number; comment: string; created_at: string }>>([]);
  const [nearbyHubs, setNearbyHubs] = useState<Array<{ id: number; name: string; category: string; distance_km: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [enquiryMsg, setEnquiryMsg] = useState('');
  const [moveInDate, setMoveInDate] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitSlot, setVisitSlot] = useState('10:00 AM - 12:00 PM');
  const [visitNotes, setVisitNotes] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading rent or photos');
  const [reportDetails, setReportDetails] = useState('');

  const loadDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{
        property: Property;
        images: Array<{ id: number; url: string; caption: string }>;
        videos: Array<{ id: number; url: string; video_type: string; title: string }>;
        verification: VerificationRecord | null;
        reviews: Array<{ id: number; author_name: string; rating: number; comment: string; created_at: string }>;
        nearbyHubs: Array<{ id: number; name: string; category: string; distance_km: number }>;
      }>(`/api/properties/${propertyId}`);
      setProperty(data.property);
      setImages(data.images);
      setVideos(data.videos);
      setVerification(data.verification);
      setReviews(data.reviews);
      setNearbyHubs(data.nearbyHubs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load property.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [propertyId]);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      await apiFetch('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({ propertyId, message: enquiryMsg, preferredMoveIn: moveInDate }),
      });
      setEnquiryMsg('');
      setActionFeedback('Enquiry sent to the property owner. Track replies in Enquiries & Messages.');
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Could not send enquiry.');
    }
  };

  const handleVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      await apiFetch('/api/visits', {
        method: 'POST',
        body: JSON.stringify({ propertyId, visitDate, visitTimeSlot: visitSlot, notes: visitNotes }),
      });
      setVisitNotes('');
      setActionFeedback('Visit request submitted! The owner will confirm your slot.');
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Could not request visit.');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ targetType: 'property', targetId: propertyId, rating: reviewRating, comment: reviewComment }),
      });
      setReviewComment('');
      loadDetails();
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Failed to post review.');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType: 'property', targetId: propertyId, reason: reportReason, details: reportDetails }),
      });
      setReportOpen(false);
      setReportDetails('');
      setActionFeedback('Report submitted to OoruToCity Trust team for review.');
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-8 w-48 bg-slate-200 dark:bg-slate-800 rounded animate-pulse mb-6" />
        <div className="h-80 w-full bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-rose-600 font-medium">{error || 'Property not found.'}</p>
        <button type="button" onClick={onBack} className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm">
          Back to Search
        </button>
      </div>
    );
  }

  const initialMoveIn = property.monthly_rent + property.security_deposit + property.maintenance_charges;
  const monthlyEstimate =
    property.monthly_rent +
    property.maintenance_charges +
    property.electricity_estimate +
    property.water_charges +
    property.internet_estimate;

  const verificationItems = [
    { label: 'Owner Identity Reviewed', checked: Boolean(verification?.identity_checked) },
    { label: 'Ownership / Rental Authorization', checked: Boolean(verification?.ownership_checked) },
    { label: 'Locality & Coordinates Confirmed', checked: Boolean(verification?.location_checked) },
    { label: 'Rent & Deposit Terms Confirmed', checked: Boolean(verification?.rent_deposit_checked) },
    { label: 'Recent Photos / Video Checked', checked: Boolean(verification?.media_checked) },
    { label: 'Availability Reconfirmed', checked: Boolean(verification?.availability_checked) },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Search Results</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAddToCalculator(property)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <Calculator className="h-3.5 w-3.5 text-teal-600" />
            <span>Compare in Cost Calculator</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleFavourite(property.id);
              setProperty((prev) => (prev ? { ...prev, is_favourite: !prev.is_favourite } : prev));
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <Heart className={`h-3.5 w-3.5 ${property.is_favourite ? 'fill-teal-600 text-teal-600' : ''}`} />
            <span>{property.is_favourite ? 'Saved' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => setReportOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-rose-600"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Report</span>
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div className="mb-6 p-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/30 text-sm text-teal-900 dark:text-teal-200 flex items-center justify-between">
          <span>{actionFeedback}</span>
          <button type="button" onClick={() => setActionFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {reportOpen && (
        <form
          onSubmit={handleReportSubmit}
          className="mb-6 p-5 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 space-y-3"
        >
          <h3 className="font-display font-semibold text-slate-900 dark:text-white">Report this Listing</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option>Misleading rent or photos</option>
              <option>Property already occupied</option>
              <option>Suspicious advance payment request</option>
              <option>Incorrect location on map</option>
            </select>
            <input
              type="text"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Provide details for our moderation team..."
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 text-xs font-semibold bg-rose-600 text-white rounded-lg">
              Submit Report
            </button>
            <button type="button" onClick={() => setReportOpen(false)} className="px-4 py-2 text-xs border rounded-lg">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-8">
          {/* Header & Images */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{property.property_type}</span>
              <span aria-hidden="true">·</span>
              <span>{property.furnishing_status}</span>
              <span aria-hidden="true">·</span>
              <span>Status: {property.status === 'available' ? 'Available' : 'Occupied'}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                {property.verification_status === 'verified' ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                )}
                {VERIFICATION_LABELS[property.verification_status]}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {property.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-teal-600 shrink-0" />
              <span>{property.exact_address_private}</span>
            </p>

            {/* Gallery */}
            {images.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`${images.length === 1 ? 'sm:col-span-2' : ''} aspect-[16/10] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900`}>
                  <img
                    src={images[0].url}
                    alt={property.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                {images.slice(1, 3).map((img) => (
                  <div key={img.id} className="aspect-[16/10] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                    <img src={img.url} alt={img.caption || property.title} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="aspect-[16/9] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-sm text-slate-500">
                No property photos uploaded yet
              </div>
            )}

            {videos.length > 0 && (
              <div className="space-y-2 pt-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Property Walkthrough & Room Videos</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {videos.map((v) => (
                    <div key={v.id} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                      <video controls className="w-full max-h-60">
                        <source src={v.url} />
                      </video>
                      <div className="px-3 py-2 text-xs text-slate-300 bg-slate-900">
                        {v.title} ({v.video_type})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Description & Specs */}
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">About This Accommodation</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{property.description}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm">
              <div>
                <div className="text-xs text-slate-500">Bedrooms / Bathrooms</div>
                <div className="font-semibold text-slate-900 dark:text-white font-mono-nums">
                  {property.bedrooms} Bed · {property.bathrooms} Bath
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Available From</div>
                <div className="font-semibold text-slate-900 dark:text-white font-mono-nums">{property.available_from}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Preferred Tenants</div>
                <div className="font-semibold text-slate-900 dark:text-white">{property.tenant_preference}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Water Supply</div>
                <div className="font-semibold text-slate-900 dark:text-white">{property.water_availability}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Electricity</div>
                <div className="font-semibold text-slate-900 dark:text-white">{property.electricity_details}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Food / Kitchen</div>
                <div className="font-semibold text-slate-900 dark:text-white">{property.food_availability}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Parking &amp; Wi-Fi</div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {property.parking ? 'Parking Yes' : 'No Parking'} · {property.wifi ? 'Wi-Fi Yes' : 'No Wi-Fi'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Gender Preference</div>
                <div className="font-semibold text-slate-900 dark:text-white">{property.gender_preference}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">House Rules</div>
                <div className="font-semibold text-slate-900 dark:text-white">{property.restrictions || 'None listed'}</div>
              </div>
            </div>
          </div>

          {/* OoruToCity Trust Verification Audit */}
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                OoruToCity Trust Verification Log
              </h2>
              <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                Status: {VERIFICATION_LABELS[property.verification_status]}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {verificationItems.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800"
                >
                  {item.checked ? (
                    <Check className="h-4 w-4 text-teal-600 shrink-0" />
                  ) : (
                    <X className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                  <span className={item.checked ? 'text-slate-900 dark:text-slate-100 font-medium' : 'text-slate-500'}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            {verification?.notes && (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Reviewer Note: {verification.notes}
                {verification.reviewed_at ? ` (Reviewed ${verification.reviewed_at.slice(0, 10)})` : ''}
              </p>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              Trust Notice: Verification reflects documents and location checks completed at review time. Always inspect the property in person or via live video before paying a deposit.
            </p>
          </div>

          {/* Map & Nearby Hubs */}
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Locality Map &amp; Nearby Hubs</h2>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${property.latitude},${property.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                <span>Open Directions in Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <PropertyMap properties={[property]} center={[property.latitude, property.longitude]} zoom={14} heightClass="h-[320px]" />

            {nearbyHubs.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs">
                {nearbyHubs.map((hub) => (
                  <div key={hub.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{hub.name}</span>
                    <span className="font-mono-nums text-teal-700 dark:text-teal-400 font-semibold">{hub.distance_km} km</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reviews */}
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Tenant &amp; Visitor Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No reviews submitted yet for this listing.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">{r.author_name}</span>
                      <span className="font-mono-nums text-xs text-teal-700 dark:text-teal-400">{r.rating} / 5</span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleReviewSubmit} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-3">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Your Rating</label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Stars
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share honest feedback about this home or locality..."
                  required
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg">
                  Post Review
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Sticky Action Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Cost Summary */}
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div>
              <div className="text-xs text-slate-500">Owner-Confirmed Monthly Rent</div>
              <div className="font-mono-nums text-3xl font-bold text-slate-900 dark:text-white">
                {formatINR(property.monthly_rent)}
                <span className="text-sm font-normal text-slate-500"> / month</span>
              </div>
            </div>

            <div className="space-y-2 text-sm pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Security Deposit (Owner)</span>
                <span className="font-mono-nums font-semibold">{formatINR(property.security_deposit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Maintenance (Owner)</span>
                <span className="font-mono-nums font-semibold">{formatINR(property.maintenance_charges)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Est. Utilities (Elec + Water + Net)</span>
                <span className="font-mono-nums">
                  {formatINR(property.electricity_estimate + property.water_charges + property.internet_estimate)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between font-semibold text-slate-900 dark:text-white">
                <span>Initial Move-in Total</span>
                <span className="font-mono-nums text-teal-700 dark:text-teal-400">{formatINR(initialMoveIn)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Est. Recurring Monthly Cost</span>
                <span className="font-mono-nums">{formatINR(monthlyEstimate)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              Owner Contact: <strong className="text-slate-900 dark:text-white">{property.owner_contact_name}</strong> ·{' '}
              <span className="font-mono-nums">{property.owner_contact_phone}</span>
            </div>
          </div>

          {/* Send Enquiry */}
          <form
            onSubmit={handleEnquirySubmit}
            className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <h3 className="font-display font-bold text-slate-900 dark:text-white">Message Owner / Enquire</h3>
            <input
              type="date"
              aria-label="Preferred Move-in Date"
              value={moveInDate}
              onChange={(e) => setMoveInDate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <textarea
              rows={3}
              required
              value={enquiryMsg}
              onChange={(e) => setEnquiryMsg(e.target.value)}
              placeholder="Introduce yourself (student/working, move-in timeline, questions)..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-500 transition-colors"
            >
              {user ? 'Send Property Enquiry' : 'Sign In to Send Enquiry'}
            </button>
          </form>

          {/* Schedule Visit */}
          <form
            onSubmit={handleVisitSubmit}
            className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <h3 className="font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-teal-600" />
              <span>Request Property Visit</span>
            </h3>
            <input
              type="date"
              required
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <select
              value={visitSlot}
              onChange={(e) => setVisitSlot(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option>10:00 AM - 12:00 PM</option>
              <option>12:00 PM - 2:00 PM</option>
              <option>4:00 PM - 6:00 PM</option>
              <option>6:00 PM - 7:30 PM</option>
            </select>
            <input
              type="text"
              value={visitNotes}
              onChange={(e) => setVisitNotes(e.target.value)}
              placeholder="Optional note (e.g., video visit or in-person)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 dark:bg-slate-800 rounded-lg hover:bg-slate-800 transition-colors"
            >
              {user ? 'Request Visit Slot' : 'Sign In to Request Visit'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
