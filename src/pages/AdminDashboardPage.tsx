import React, { useState, useEffect } from 'react';
import { ShieldCheck, CheckSquare } from 'lucide-react';
import type { PageId, User } from '../types';
import { apiFetch, formatINR, VERIFICATION_LABELS } from '../lib/api';

interface AdminDashboardPageProps {
  user: User | null;
  onNavigate: (page: PageId) => void;
}

interface VerificationQueueItem {
  id: number;
  title: string;
  city: string;
  locality: string;
  monthly_rent: number;
  security_deposit: number;
  verification_status: string;
  owner_contact_name: string;
  identity_checked: number;
  ownership_checked: number;
  location_checked: number;
  rent_deposit_checked: number;
  media_checked: number;
  availability_checked: number;
  notes: string;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ user, onNavigate }) => {
  const [data, setData] = useState<{
    counts: Record<string, number>;
    byCity: Array<{ city: string; count: number; avg_rent: number }>;
    byVerification: Array<{ status: string; count: number }>;
    verificationQueue: VerificationQueueItem[];
    usersList: Array<Record<string, unknown>>;
    reportsList: Array<Record<string, unknown>>;
    auditLogs: Array<Record<string, unknown>>;
    serviceProviders: Array<Record<string, unknown>>;
  } | null>(null);
  const [tab, setTab] = useState<'overview' | 'verification' | 'users' | 'reports' | 'cities' | 'services' | 'logs'>('overview');
  const [selectedVer, setSelectedVer] = useState<VerificationQueueItem | null>(null);
  const [checks, setChecks] = useState({
    identityChecked: false,
    ownershipChecked: false,
    locationChecked: false,
    rentDepositChecked: false,
    mediaChecked: false,
    availabilityChecked: false,
    status: 'verified',
    notes: '',
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add city form
  const [newCity, setNewCity] = useState({
    name: '',
    state: '',
    latitude: '',
    longitude: '',
    overview: '',
    popularLocalities: '',
  });

  const loadAdmin = async () => {
    try {
      const res = await apiFetch<typeof data>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to load admin console.');
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdmin();
    }
  }, [user?.id, user?.role]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <ShieldCheck className="h-10 w-10 text-teal-600 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Administrator Portal</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Administrator authentication is required to access OoruToCity Trust verification tools, platform metrics, and moderation queues.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 text-sm font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg"
        >
          Sign In / Setup Admin Account
        </button>
      </div>
    );
  }

  const openVerificationEditor = (item: VerificationQueueItem) => {
    setSelectedVer(item);
    setChecks({
      identityChecked: Boolean(item.identity_checked),
      ownershipChecked: Boolean(item.ownership_checked),
      locationChecked: Boolean(item.location_checked),
      rentDepositChecked: Boolean(item.rent_deposit_checked),
      mediaChecked: Boolean(item.media_checked),
      availabilityChecked: Boolean(item.availability_checked),
      status: item.verification_status,
      notes: item.notes || '',
    });
  };

  const submitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVer) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/admin/verifications/${selectedVer.id}`, {
        method: 'PATCH',
        body: JSON.stringify(checks),
      });
      setFeedback(`Updated verification status for "${selectedVer.title}".`);
      setSelectedVer(null);
      loadAdmin();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Verification update failed.');
    }
  };

  if (!data) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">Loading administrator metrics...</div>;
  }

  const maxCityCount = Math.max(1, ...data.byCity.map((c) => c.count));

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            OoruToCity Administrator Console
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">Live SQLite database telemetry, Trust verifications, and governance</p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs font-medium">
          {[
            ['overview', 'Overview'],
            ['verification', 'Verification Queue'],
            ['users', 'Users'],
            ['reports', 'Reports'],
            ['cities', 'Cities'],
            ['services', 'Services'],
            ['logs', 'Audit Logs'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key as typeof tab)}
              className={`px-3 py-1.5 rounded-lg border ${
                tab === key ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg border border-teal-200 bg-teal-50 dark:bg-teal-950/30 dark:border-teal-800 text-sm text-teal-800 dark:text-teal-200">
          {feedback}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              ['Total Users', data.counts.totalUsers],
              ['Owners / Seekers', `${data.counts.totalOwners} / ${data.counts.totalSeekers}`],
              ['Total Properties', data.counts.totalProperties],
              ['Verified Homes', data.counts.verifiedProperties],
              ['Pending Checks', data.counts.pendingVerifications],
              ['Active / Occupied', `${data.counts.activeListings} / ${data.counts.occupiedListings}`],
              ['Total Enquiries', data.counts.totalEnquiries],
              ['Open Reports', data.counts.reportedListings],
              ['Service Providers', data.counts.serviceProviders],
            ].map(([label, val]) => (
              <div key={String(label)} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">{label}</div>
                <div className="font-mono-nums text-xl font-bold text-slate-900 dark:text-white mt-1">{val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* City Distribution Bar Chart */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h2 className="font-display font-bold text-slate-900 dark:text-white">Listings &amp; Average Rent by City</h2>
              <div className="space-y-3">
                {data.byCity.map((c) => (
                  <div key={c.city} className="space-y-1 text-xs">
                    <div className="flex justify-between font-medium">
                      <span>{c.city}</span>
                      <span className="font-mono-nums">
                        {c.count} listings · Avg {formatINR(c.avg_rent)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full"
                        style={{ width: `${Math.round((c.count / maxCityCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Verification Pipeline Chart */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h2 className="font-display font-bold text-slate-900 dark:text-white">Verification Pipeline Breakdown</h2>
              <div className="space-y-3">
                {data.byVerification.map((v) => (
                  <div key={v.status} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-sm">
                    <span className="font-medium">
                      {VERIFICATION_LABELS[v.status as keyof typeof VERIFICATION_LABELS] || v.status}
                    </span>
                    <span className="font-mono-nums font-bold text-teal-700 dark:text-teal-400">{v.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'verification' && (
        <div className="space-y-6">
          {selectedVer && (
            <form onSubmit={submitVerification} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-teal-600 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-teal-600" />
                  <span>Review: {selectedVer.title}</span>
                </h2>
                <button type="button" onClick={() => setSelectedVer(null)} className="text-xs underline">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                {[
                  ['identityChecked', 'Owner Identity Reviewed'],
                  ['ownershipChecked', 'Ownership / Authorization Reviewed'],
                  ['locationChecked', 'Location Coordinates Confirmed'],
                  ['rentDepositChecked', 'Rent & Deposit Terms Confirmed'],
                  ['mediaChecked', 'Recent Photos / Video Checked'],
                  ['availabilityChecked', 'Availability Reconfirmed'],
                ].map(([field, label]) => (
                  <label key={field} className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(checks[field as keyof typeof checks])}
                      onChange={(e) => setChecks((prev) => ({ ...prev, [field]: e.target.checked }))}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-medium mb-1">Verification Stage</label>
                  <select
                    value={checks.status}
                    onChange={(e) => setChecks((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="unverified">Unverified</option>
                    <option value="identity_submitted">Identity Submitted</option>
                    <option value="documents_under_review">Documents Under Review</option>
                    <option value="location_reviewed">Location Reviewed</option>
                    <option value="availability_confirmed">Availability Confirmed</option>
                    <option value="verified">OoruToCity Verified (All 6 checks required)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Reviewer Audit Notes</label>
                  <input
                    type="text"
                    value={checks.notes}
                    onChange={(e) => setChecks((prev) => ({ ...prev, notes: e.target.value }))}
                    placeholder="Document what was checked..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <button type="submit" className="px-5 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg">
                Save Verification Audit
              </button>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">City / Locality</th>
                  <th className="px-4 py-3">Rent</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.verificationQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{item.title}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      {item.locality}, {item.city}
                    </td>
                    <td className="px-4 py-3 font-mono-nums">{formatINR(item.monthly_rent)}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-teal-700 dark:text-teal-400">
                      {VERIFICATION_LABELS[item.verification_status as keyof typeof VERIFICATION_LABELS] || item.verification_status}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openVerificationEditor(item)}
                        className="px-3 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg"
                      >
                        Review Checks
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.usersList.map((u) => {
                const uid = Number(u.id);
                const active = Number(u.is_active) === 1;
                return (
                  <tr key={uid}>
                    <td className="px-4 py-3 font-medium">{String(u.full_name)}</td>
                    <td className="px-4 py-3 text-slate-500">{String(u.email)}</td>
                    <td className="px-4 py-3 capitalize">{String(u.role)}</td>
                    <td className="px-4 py-3 text-xs">{active ? 'Active' : 'Suspended'}</td>
                    <td className="px-4 py-3 text-right">
                      {uid !== user.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/users/${uid}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isActive: !active }),
                            });
                            loadAdmin();
                          }}
                          className="px-3 py-1 text-xs border rounded-lg"
                        >
                          {active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-3">
          {data.reportsList.length === 0 ? (
            <p className="text-sm text-slate-500">No reports filed.</p>
          ) : (
            data.reportsList.map((r) => (
              <div key={Number(r.id)} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <div className="font-semibold">
                    [{String(r.target_type)} #{String(r.target_id)}] {String(r.reason)}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Reported by {String(r.reporter_name)} · {String(r.details)}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold uppercase">{String(r.status)}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/reports/${Number(r.id)}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: 'resolved', adminNotes: 'Reviewed by admin' }),
                      });
                      loadAdmin();
                    }}
                    className="px-3 py-1 bg-teal-600 text-white rounded-lg"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'cities' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiFetch('/api/admin/cities', { method: 'POST', body: JSON.stringify(newCity) });
              setFeedback(`Added city ${newCity.name}.`);
              setNewCity({ name: '', state: '', latitude: '', longitude: '', overview: '', popularLocalities: '' });
              loadAdmin();
            } catch (err) {
              setFeedback(err instanceof Error ? err.message : 'Failed to add city.');
            }
          }}
          className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 max-w-2xl"
        >
          <h2 className="font-display font-bold">Expand to New Indian City</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <input type="text" required placeholder="City Name (e.g. Indore)" value={newCity.name} onChange={(e) => setNewCity({ ...newCity, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="text" required placeholder="State (e.g. Madhya Pradesh)" value={newCity.state} onChange={(e) => setNewCity({ ...newCity, state: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="number" step="any" required placeholder="Latitude (e.g. 22.7196)" value={newCity.latitude} onChange={(e) => setNewCity({ ...newCity, latitude: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums" />
            <input type="number" step="any" required placeholder="Longitude (e.g. 75.8577)" value={newCity.longitude} onChange={(e) => setNewCity({ ...newCity, longitude: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums" />
          </div>
          <input type="text" placeholder="Popular Localities (comma separated)" value={newCity.popularLocalities} onChange={(e) => setNewCity({ ...newCity, popularLocalities: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <textarea rows={2} placeholder="City overview" value={newCity.overview} onChange={(e) => setNewCity({ ...newCity, overview: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <button type="submit" className="px-5 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg">Add City</button>
        </form>
      )}

      {tab === 'services' && (
        <div className="space-y-3">
          {data.serviceProviders.map((sp) => (
            <div key={Number(sp.id)} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div>
                <div className="font-semibold">{String(sp.business_name)}</div>
                <div className="text-xs text-slate-500">
                  {String(sp.city)} · {String(sp.category)} · {String(sp.contact_phone)}
                </div>
              </div>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/services/${Number(sp.id)}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ isVerified: Number(sp.is_verified) !== 1, isSponsored: Number(sp.is_sponsored) === 1 }),
                    });
                    loadAdmin();
                  }}
                  className="px-3 py-1 rounded-lg border"
                >
                  {Number(sp.is_verified) === 1 ? 'Verified Provider' : 'Verify Provider'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/services/${Number(sp.id)}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ isVerified: Number(sp.is_verified) === 1, isSponsored: Number(sp.is_sponsored) !== 1 }),
                    });
                    loadAdmin();
                  }}
                  className="px-3 py-1 rounded-lg border"
                >
                  {Number(sp.is_sponsored) === 1 ? 'Sponsored On' : 'Mark Sponsored'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'logs' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.auditLogs.map((log) => (
                <tr key={Number(log.id)}>
                  <td className="px-4 py-2.5 font-mono-nums text-slate-500">{String(log.created_at)}</td>
                  <td className="px-4 py-2.5 font-medium">{String(log.admin_name)}</td>
                  <td className="px-4 py-2.5 font-mono-nums">{String(log.action)}</td>
                  <td className="px-4 py-2.5">{String(log.target_type)} #{String(log.target_id ?? '')}</td>
                  <td className="px-4 py-2.5 text-slate-500">{String(log.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
