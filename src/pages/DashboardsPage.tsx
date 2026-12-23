import React, { useState, useEffect } from 'react';
import { Bell, MessageSquare, Trash2, Edit3, Check, X } from 'lucide-react';
import type { PageId, Property, User } from '../types';
import { apiFetch, formatINR, VERIFICATION_LABELS } from '../lib/api';
import { PropertyCard } from '../components/PropertyCard';

interface DashboardsPageProps {
  mode: 'owner-dashboard' | 'seeker-dashboard' | 'enquiries' | 'messages' | 'notifications';
  user: User | null;
  onNavigate: (page: PageId) => void;
  onOpenProperty: (id: number) => void;
  onRefreshNotifications: () => void;
}

export const DashboardsPage: React.FC<DashboardsPageProps> = ({
  mode,
  user,
  onNavigate,
  onOpenProperty,
  onRefreshNotifications,
}) => {
  const [ownerProperties, setOwnerProperties] = useState<Property[]>([]);
  const [favourites, setFavourites] = useState<Property[]>([]);
  const [enquiries, setEnquiries] = useState<Array<Record<string, unknown>>>([]);
  const [visits, setVisits] = useState<Array<Record<string, unknown>>>([]);
  const [messages, setMessages] = useState<Array<Record<string, unknown>>>([]);
  const [notifications, setNotifications] = useState<Array<Record<string, unknown>>>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [editingProp, setEditingProp] = useState<Property | null>(null);
  const [editRent, setEditRent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [chatPeerId, setChatPeerId] = useState<number | null>(null);
  const [chatBody, setChatBody] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Seeker profile quick editor
  const [originTown, setOriginTown] = useState('');
  const [preferredCity, setPreferredCity] = useState('');
  const [occupation, setOccupation] = useState('');

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (mode === 'owner-dashboard') {
        const [propsRes, enqRes] = await Promise.all([
          apiFetch<{ properties: Property[] }>('/api/properties?ownerOnly=1'),
          apiFetch<{ enquiries: Array<Record<string, unknown>>; visits: Array<Record<string, unknown>> }>('/api/enquiries'),
        ]);
        setOwnerProperties(propsRes.properties);
        setEnquiries(enqRes.enquiries);
        setVisits(enqRes.visits);
      } else if (mode === 'seeker-dashboard') {
        const [favRes, enqRes, meRes] = await Promise.all([
          apiFetch<{ favourites: Property[] }>('/api/favourites'),
          apiFetch<{ enquiries: Array<Record<string, unknown>>; visits: Array<Record<string, unknown>> }>('/api/enquiries'),
          apiFetch<{ profile: Record<string, string> | null }>('/api/auth/me'),
        ]);
        setFavourites(favRes.favourites);
        setEnquiries(enqRes.enquiries);
        setVisits(enqRes.visits);
        if (meRes.profile) {
          setOriginTown(meRes.profile.origin_town || '');
          setPreferredCity(meRes.profile.preferred_city || '');
          setOccupation(meRes.profile.occupation || '');
        }
      } else if (mode === 'enquiries') {
        const enqRes = await apiFetch<{ enquiries: Array<Record<string, unknown>>; visits: Array<Record<string, unknown>> }>('/api/enquiries');
        setEnquiries(enqRes.enquiries);
        setVisits(enqRes.visits);
      } else if (mode === 'messages') {
        const msgRes = await apiFetch<{ messages: Array<Record<string, unknown>> }>('/api/messages');
        setMessages(msgRes.messages);
        onRefreshNotifications();
      } else if (mode === 'notifications') {
        const notifRes = await apiFetch<{ notifications: Array<Record<string, unknown>> }>('/api/notifications');
        setNotifications(notifRes.notifications);
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [mode, user?.id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Sign In Required</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Please sign in to access your OoruToCity dashboard, saved homes, enquiries, and messages.
        </p>
        <button type="button" onClick={() => onNavigate('login')} className="px-5 py-2.5 text-sm font-semibold bg-teal-600 text-white rounded-lg">
          Go to Login
        </button>
      </div>
    );
  }

  const handleTogglePropertyStatus = async (prop: Property) => {
    const nextStatus = prop.status === 'available' ? 'occupied' : 'available';
    await apiFetch(`/api/properties/${prop.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadData();
  };

  const handleDeleteProperty = async (id: number) => {
    if (!window.confirm('Delete this property listing permanently?')) return;
    await apiFetch(`/api/properties/${id}`, { method: 'DELETE' });
    loadData();
  };

  const handleSavePropertyEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProp) return;
    await apiFetch(`/api/properties/${editingProp.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: editTitle, monthlyRent: Number(editRent) }),
    });
    setEditingProp(null);
    loadData();
  };

  const handleEnquiryAction = async (id: number, status: string, ownerReply?: string) => {
    await apiFetch(`/api/enquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ownerReply }),
    });
    loadData();
  };

  const handleVisitAction = async (id: number, status: string) => {
    await apiFetch(`/api/visits/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadData();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ fullName: user.full_name, phone: user.phone, originTown, preferredCity, occupation }),
    });
    setStatusMessage('Profile preferences saved.');
  };

  // Group message threads by peer
  const peersMap = new Map<number, { peerId: number; peerName: string; lastMsg: string }>();
  for (const m of messages) {
    const senderId = Number(m.sender_id);
    const receiverId = Number(m.receiver_id);
    const peerId = senderId === user.id ? receiverId : senderId;
    const peerName = senderId === user.id ? String(m.receiver_name) : String(m.sender_name);
    peersMap.set(peerId, { peerId, peerName, lastMsg: String(m.body) });
  }
  const peers = Array.from(peersMap.values());
  const activePeerId = chatPeerId ?? (peers[0]?.peerId ?? null);
  const activeMessages = messages.filter(
    (m) =>
      (Number(m.sender_id) === user.id && Number(m.receiver_id) === activePeerId) ||
      (Number(m.receiver_id) === user.id && Number(m.sender_id) === activePeerId)
  );

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeerId || !chatBody.trim()) return;
    await apiFetch('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ receiverId: activePeerId, contextType: 'direct', body: chatBody }),
    });
    setChatBody('');
    loadData();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'owner-dashboard'
              ? 'House Owner Dashboard'
              : mode === 'seeker-dashboard'
                ? 'House Seeker Dashboard'
                : mode === 'enquiries'
                  ? 'Enquiries & Property Visits'
                  : mode === 'messages'
                    ? 'Private Messages'
                    : 'Notifications'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Signed in as {user.full_name} ({user.role})
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-medium">
          {(user.role === 'owner' || user.role === 'admin') && (
            <button
              type="button"
              onClick={() => onNavigate('owner-dashboard')}
              className={`px-3 py-1.5 rounded-lg border ${
                mode === 'owner-dashboard' ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              Owner Hub
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('seeker-dashboard')}
            className={`px-3 py-1.5 rounded-lg border ${
              mode === 'seeker-dashboard' ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            Seeker Hub
          </button>
          <button
            type="button"
            onClick={() => onNavigate('enquiries')}
            className={`px-3 py-1.5 rounded-lg border ${
              mode === 'enquiries' ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            Enquiries &amp; Visits
          </button>
          <button
            type="button"
            onClick={() => onNavigate('messages')}
            className={`px-3 py-1.5 rounded-lg border ${
              mode === 'messages' ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            Messages
          </button>
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className={`px-3 py-1.5 rounded-lg border ${
              mode === 'notifications' ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            Notifications
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-sm text-teal-800 dark:text-teal-200">
          {statusMessage}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : (
        <>
          {/* OWNER DASHBOARD */}
          {mode === 'owner-dashboard' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Your Listings</div>
                  <div className="font-mono-nums text-2xl font-bold mt-1">{ownerProperties.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Available Now</div>
                  <div className="font-mono-nums text-2xl font-bold text-teal-600 mt-1">
                    {ownerProperties.filter((p) => p.status === 'available').length}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Total Listing Views</div>
                  <div className="font-mono-nums text-2xl font-bold mt-1">
                    {ownerProperties.reduce((acc, p) => acc + (p.views_count || 0), 0)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Enquiries &amp; Visits</div>
                  <div className="font-mono-nums text-2xl font-bold mt-1">{enquiries.length + visits.length}</div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">Manage Properties</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('add-property')}
                  className="px-4 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg"
                >
                  + Add New Property
                </button>
              </div>

              {editingProp && (
                <form onSubmit={handleSavePropertyEdit} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-teal-500 space-y-3">
                  <div className="font-semibold text-sm">Edit Listing #{editingProp.id}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      required
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      value={editRent}
                      onChange={(e) => setEditRent(e.target.value)}
                      required
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-teal-600 text-white rounded-lg">
                      Save Changes
                    </button>
                    <button type="button" onClick={() => setEditingProp(null)} className="px-3 py-1.5 text-xs border rounded-lg">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {ownerProperties.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-sm text-slate-500">You have not published any properties yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {ownerProperties.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <button type="button" onClick={() => onOpenProperty(p.id)} className="font-display font-bold text-slate-900 dark:text-white hover:text-teal-600 text-left">
                          {p.title}
                        </button>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {p.locality}, {p.city} · <span className="font-mono-nums">{formatINR(p.monthly_rent)}/mo</span> · Views: {p.views_count} ·{' '}
                          {VERIFICATION_LABELS[p.verification_status]}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => handleTogglePropertyStatus(p)}
                          className={`px-3 py-1.5 rounded-lg font-medium border ${
                            p.status === 'available'
                              ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                              : 'border-amber-600 text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {p.status === 'available' ? 'Mark Occupied' : 'Mark Available'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProp(p);
                            setEditTitle(p.title);
                            setEditRent(String(p.monthly_rent));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProperty(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SEEKER DASHBOARD */}
          {mode === 'seeker-dashboard' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <form onSubmit={handleSaveProfile} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h2 className="font-display font-bold text-slate-900 dark:text-white">Relocation Profile</h2>
                  <input
                    type="text"
                    value={originTown}
                    onChange={(e) => setOriginTown(e.target.value)}
                    placeholder="Hometown / Origin Village or Town"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={preferredCity}
                    onChange={(e) => setPreferredCity(e.target.value)}
                    placeholder="Target City (e.g. Bengaluru)"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="Student or Role (e.g. Analyst)"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <button type="submit" className="w-full py-2 text-xs font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg">
                    Save Profile
                  </button>
                </form>

                <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('ai-match')}
                    className="text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600"
                  >
                    <div className="font-display font-bold text-slate-900 dark:text-white">Work-to-Home Match</div>
                    <p className="text-xs text-slate-500 mt-1">Get ranked homes matched to your college or office commute.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('settlement')}
                    className="text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600"
                  >
                    <div className="font-display font-bold text-slate-900 dark:text-white">First 30 Days Passport</div>
                    <p className="text-xs text-slate-500 mt-1">Check off moving, Wi-Fi, transit, and document tasks.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('roommates')}
                    className="text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600"
                  >
                    <div className="font-display font-bold text-slate-900 dark:text-white">Roommate Finder</div>
                    <p className="text-xs text-slate-500 mt-1">Match with verified seekers sharing your city &amp; budget.</p>
                  </button>
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-bold mb-4">Saved Shortlisted Properties ({favourites.length})</h2>
                {favourites.length === 0 ? (
                  <div className="p-8 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <p className="text-sm text-slate-500">Save properties while searching to compare them here.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {favourites.map((p) => (
                      <PropertyCard key={p.id} property={{ ...p, is_favourite: true }} onOpen={onOpenProperty} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ENQUIRIES & VISITS */}
          {(mode === 'enquiries' || mode === 'owner-dashboard' || mode === 'seeker-dashboard') && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="font-display text-lg font-bold">Property Enquiries ({enquiries.length})</h2>
                {enquiries.length === 0 ? (
                  <p className="text-sm text-slate-500">No property enquiries yet.</p>
                ) : (
                  <div className="space-y-3">
                    {enquiries.map((e) => {
                      const id = Number(e.id);
                      const isOwnerView = Number(e.owner_id) === user.id;
                      return (
                        <div key={id} className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm space-y-2">
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">{String(e.property_title)}</span>
                            <span className="text-xs font-medium uppercase text-teal-700 dark:text-teal-400">{String(e.status)}</span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{String(e.message)}</p>
                          {Boolean(e.owner_reply) && (
                            <p className="text-xs text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-800">
                              Owner Reply: {String(e.owner_reply)}
                            </p>
                          )}
                          {isOwnerView ? (
                            <div className="flex gap-2 pt-1">
                              <input
                                type="text"
                                value={replyDrafts[id] ?? ''}
                                onChange={(ev) => setReplyDrafts((prev) => ({ ...prev, [id]: ev.target.value }))}
                                placeholder="Write reply..."
                                className="flex-1 px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                              />
                              <button
                                type="button"
                                onClick={() => handleEnquiryAction(id, 'responded', replyDrafts[id] || 'Thanks for reaching out!')}
                                className="px-2.5 py-1 text-xs font-semibold bg-teal-600 text-white rounded"
                              >
                                Reply
                              </button>
                            </div>
                          ) : (
                            String(e.status) !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => handleEnquiryAction(id, 'cancelled')}
                                className="text-xs text-rose-600 hover:underline"
                              >
                                Cancel Enquiry
                              </button>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="font-display text-lg font-bold">Scheduled Visits ({visits.length})</h2>
                {visits.length === 0 ? (
                  <p className="text-sm text-slate-500">No visit requests yet.</p>
                ) : (
                  <div className="space-y-3">
                    {visits.map((v) => {
                      const id = Number(v.id);
                      const isOwnerView = Number(v.owner_id) === user.id;
                      return (
                        <div key={id} className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm space-y-2">
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">{String(v.property_title)}</span>
                            <span className="text-xs font-medium uppercase text-teal-700 dark:text-teal-400">{String(v.status)}</span>
                          </div>
                          <div className="text-xs font-mono-nums text-slate-600 dark:text-slate-400">
                            {String(v.visit_date)} · {String(v.visit_time_slot)}
                          </div>
                          {isOwnerView && String(v.status) === 'requested' && (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleVisitAction(id, 'confirmed')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-teal-600 text-white rounded"
                              >
                                <Check className="h-3 w-3" /> Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVisitAction(id, 'rejected')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-rose-600 text-white rounded"
                              >
                                <X className="h-3 w-3" /> Decline
                              </button>
                            </div>
                          )}
                          {!isOwnerView && String(v.status) === 'requested' && (
                            <button
                              type="button"
                              onClick={() => handleVisitAction(id, 'cancelled')}
                              className="text-xs text-rose-600 hover:underline"
                            >
                              Cancel Visit
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MESSAGES */}
          {mode === 'messages' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 min-h-[420px]">
              <div className="md:col-span-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <h2 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-teal-600" />
                  <span>Conversations</span>
                </h2>
                {peers.length === 0 ? (
                  <p className="text-xs text-slate-500">Send a property enquiry or connect with a roommate to start chatting.</p>
                ) : (
                  peers.map((peer) => (
                    <button
                      key={peer.peerId}
                      type="button"
                      onClick={() => setChatPeerId(peer.peerId)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        activePeerId === peer.peerId
                          ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/20'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">{peer.peerName}</div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{peer.lastMsg}</div>
                    </button>
                  ))
                )}
              </div>

              <div className="md:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between">
                <div className="space-y-3 overflow-y-auto max-h-96 pr-1">
                  {activeMessages.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-12">Select a conversation to view messages.</p>
                  ) : (
                    activeMessages.map((m) => {
                      const isMe = Number(m.sender_id) === user.id;
                      return (
                        <div key={Number(m.id)} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`max-w-[80%] px-3.5 py-2 rounded-xl text-sm ${
                              isMe
                                ? 'bg-slate-900 dark:bg-teal-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {String(m.body)}
                          </div>
                          <span className="text-[11px] text-slate-400 mt-1">{String(m.created_at).slice(0, 16)}</span>
                        </div>
                      );
                    })
                  )}
                </div>

                {activePeerId && (
                  <form onSubmit={handleSendMessage} className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                    <input
                      type="text"
                      value={chatBody}
                      onChange={(e) => setChatBody(e.target.value)}
                      placeholder="Write a message..."
                      className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg">
                      Send
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {mode === 'notifications' && (
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold flex items-center gap-2">
                  <Bell className="h-4 w-4 text-teal-600" />
                  <span>Recent Activity</span>
                </h2>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
                    onRefreshNotifications();
                    loadData();
                  }}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Mark all as read
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-500">No notifications yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {notifications.map((n) => (
                    <div key={Number(n.id)} className="py-3 flex items-start justify-between gap-4 text-sm">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{String(n.title)}</div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{String(n.message)}</p>
                      </div>
                      <span className="text-[11px] font-mono-nums text-slate-400 shrink-0">{String(n.created_at).slice(0, 10)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
