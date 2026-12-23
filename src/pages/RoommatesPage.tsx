import React, { useState, useEffect } from 'react';
import { Users, Check, X, ShieldAlert, MessageSquare } from 'lucide-react';
import type { CityInfo, PageId, RoommateProfile, User } from '../types';
import { apiFetch, formatINR } from '../lib/api';

interface RoommatesPageProps {
  mode: 'roommates' | 'roommate-profile';
  user: User | null;
  cities: CityInfo[];
  onNavigate: (page: PageId) => void;
}

export const RoommatesPage: React.FC<RoommatesPageProps> = ({ mode, user, cities, onNavigate }) => {
  const [profiles, setProfiles] = useState<RoommateProfile[]>([]);
  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([]);
  const [cityFilter, setCityFilter] = useState('All');
  const [maxBudget, setMaxBudget] = useState('');
  const [foodFilter, setFoodFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [introMsgs, setIntroMsgs] = useState<Record<number, string>>({});

  // Profile editor state
  const [displayName, setDisplayName] = useState(user?.full_name ?? '');
  const [ageRange, setAgeRange] = useState('21-25');
  const [occupationStatus, setOccupationStatus] = useState('Working Professional');
  const [preferredCity, setPreferredCity] = useState('Bengaluru');
  const [preferredLocality, setPreferredLocality] = useState('');
  const [budgetMin, setBudgetMin] = useState('6000');
  const [budgetMax, setBudgetMax] = useState('12000');
  const [moveInDate, setMoveInDate] = useState('2027-01-01');
  const [roomSharingPref, setRoomSharingPref] = useState('Twin Sharing');
  const [foodPreference, setFoodPreference] = useState('Vegetarian');
  const [accommodationType, setAccommodationType] = useState('Apartment');
  const [lifestyleText, setLifestyleText] = useState('Early Riser, Non-Smoker, Clean Kitchen');
  const [bio, setBio] = useState('');

  // Mutual private chat
  const [activeChatUserId, setActiveChatUserId] = useState<number | null>(null);
  const [chatText, setChatText] = useState('');

  const loadRoommates = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (cityFilter !== 'All') params.set('city', cityFilter);
      if (maxBudget) params.set('maxBudget', maxBudget);
      if (foodFilter !== 'All') params.set('foodPref', foodFilter);
      const res = await apiFetch<{ profiles: RoommateProfile[]; myProfile: Record<string, unknown> | null }>(
        `/api/roommates?${params.toString()}`
      );
      setProfiles(res.profiles);
      if (res.myProfile) {
        setDisplayName(String(res.myProfile.display_name || ''));
        setAgeRange(String(res.myProfile.age_range || '21-25'));
        setOccupationStatus(String(res.myProfile.occupation_status || ''));
        setPreferredCity(String(res.myProfile.preferred_city || 'Bengaluru'));
        setPreferredLocality(String(res.myProfile.preferred_locality || ''));
        setBudgetMin(String(res.myProfile.budget_min || 6000));
        setBudgetMax(String(res.myProfile.budget_max || 12000));
        setMoveInDate(String(res.myProfile.move_in_date || '2027-01-01'));
        setRoomSharingPref(String(res.myProfile.room_sharing_pref || 'Twin Sharing'));
        setFoodPreference(String(res.myProfile.food_preference || 'Vegetarian'));
        setAccommodationType(String(res.myProfile.accommodation_type || 'Apartment'));
        setBio(String(res.myProfile.bio || ''));
        const lp = res.myProfile.lifestyle_prefs as string[] | undefined;
        if (Array.isArray(lp)) setLifestyleText(lp.join(', '));
      }
      if (user) {
        const reqRes = await apiFetch<{ requests: Array<Record<string, unknown>> }>('/api/roommates/requests');
        setRequests(reqRes.requests);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to load roommate profiles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoommates();
  }, [cityFilter, maxBudget, foodFilter, user?.id]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      await apiFetch('/api/roommates/profile', {
        method: 'POST',
        body: JSON.stringify({
          displayName,
          ageRange,
          occupationStatus,
          preferredCity,
          preferredLocality,
          budgetMin: Number(budgetMin),
          budgetMax: Number(budgetMax),
          moveInDate,
          roomSharingPref,
          foodPreference,
          accommodationType,
          lifestylePrefs: lifestyleText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          bio,
        }),
      });
      setFeedback('Your roommate profile is saved and matching scores updated.');
      onNavigate('roommates');
      loadRoommates();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save profile.');
    }
  };

  const handleSendRequest = async (targetUserId: number) => {
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      await apiFetch('/api/roommates/request', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId,
          introMessage: introMsgs[targetUserId] || 'Hi! Our city and budget preferences align. Would you like to connect?',
        }),
      });
      setFeedback('Connection request sent. Private messaging unlocks once mutually accepted.');
      loadRoommates();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not send connection request.');
    }
  };

  const handleRequestAction = async (requestId: number, action: 'accepted' | 'rejected' | 'blocked') => {
    await apiFetch(`/api/roommates/request/${requestId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    loadRoommates();
  };

  const handleReportProfile = async (targetUserId: number) => {
    if (!user) {
      onNavigate('login');
      return;
    }
    const reason = window.prompt('Reason for reporting this roommate profile:');
    if (!reason) return;
    await apiFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify({ targetType: 'roommate', targetId: targetUserId, reason }),
    });
    setFeedback('Report submitted to moderators.');
  };

  const handleSendPrivateChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatUserId || !chatText.trim()) return;
    try {
      await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({ receiverId: activeChatUserId, contextType: 'roommate', body: chatText }),
      });
      setChatText('');
      setActiveChatUserId(null);
      setFeedback('Private message sent! View full thread in Messages.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to send message.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-teal-600" />
            <span>{mode === 'roommate-profile' ? 'My Roommate Profile' : 'Smart Roommate Finder'}</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Personal phone numbers and emails stay private. Direct messaging unlocks only after mutual acceptance.
          </p>
        </div>

        <div className="flex gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onNavigate('roommates')}
            className={`px-4 py-2 rounded-lg border ${
              mode === 'roommates' ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            Browse Roommates
          </button>
          <button
            type="button"
            onClick={() => onNavigate('roommate-profile')}
            className={`px-4 py-2 rounded-lg border ${
              mode === 'roommate-profile' ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            Create / Edit My Profile
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-sm text-teal-800 dark:text-teal-200">
          {feedback}
        </div>
      )}

      {mode === 'roommate-profile' ? (
        <form onSubmit={handleSaveProfile} className="max-w-3xl p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-sm">
          <h2 className="font-display text-lg font-bold">Your Public Roommate Preferences (Zero Private Contact Info Exposed)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input type="text" required placeholder="Display Name (e.g. Arjun V.)" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <select value={ageRange} onChange={(e) => setAgeRange(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option>18-21</option>
              <option>21-25</option>
              <option>24-28</option>
              <option>28-35</option>
            </select>
            <input type="text" required placeholder="Student / Occupation Status" value={occupationStatus} onChange={(e) => setOccupationStatus(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <select value={preferredCity} onChange={(e) => setPreferredCity(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              {cities.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
            <input type="text" placeholder="Preferred Locality (e.g. BTM Layout)" value={preferredLocality} onChange={(e) => setPreferredLocality(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="number" placeholder="Min Budget (₹)" value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums" />
            <input type="number" required placeholder="Max Budget (₹)" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums" />
            <select value={roomSharingPref} onChange={(e) => setRoomSharingPref(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option>Twin Sharing</option>
              <option>Private Room in 2BHK/3BHK</option>
              <option>Triple Sharing</option>
            </select>
            <select value={foodPreference} onChange={(e) => setFoodPreference(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option>Vegetarian</option>
              <option>Eggetarian</option>
              <option>Flexible (Veg/Non-Veg)</option>
              <option>Jain Vegetarian</option>
            </select>
            <select value={accommodationType} onChange={(e) => setAccommodationType(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option>Apartment</option>
              <option>PG Accommodation</option>
              <option>Independent House</option>
              <option>Hostel</option>
            </select>
            <input type="text" placeholder="Lifestyle tags (comma separated)" value={lifestyleText} onChange={(e) => setLifestyleText(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          </div>
          <textarea rows={3} placeholder="Short introduction (workplace/college area, daily routine, quiet hours)..." value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <button type="submit" className="px-5 py-2.5 text-sm font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-500">
            Save Roommate Profile
          </button>
        </form>
      ) : (
        <>
          {/* Incoming & Outgoing Connection Requests */}
          {user && requests.length > 0 && (
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <h2 className="font-display font-bold text-sm text-slate-900 dark:text-white">Your Roommate Connection Requests</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {requests.map((r) => {
                  const isReceiver = Number(r.receiver_user_id) === user.id;
                  const peerName = isReceiver ? String(r.sender_name) : String(r.receiver_name);
                  const peerId = isReceiver ? Number(r.sender_user_id) : Number(r.receiver_user_id);
                  return (
                    <div key={Number(r.id)} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {peerName} · <span className="uppercase text-teal-700 dark:text-teal-400">{String(r.status)}</span>
                        </div>
                        <div className="text-slate-500 mt-0.5">{String(r.intro_message)}</div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        {isReceiver && String(r.status) === 'pending' && (
                          <>
                            <button type="button" onClick={() => handleRequestAction(Number(r.id), 'accepted')} className="p-1.5 rounded bg-teal-600 text-white" title="Accept">
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => handleRequestAction(Number(r.id), 'rejected')} className="p-1.5 rounded bg-rose-600 text-white" title="Reject">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {String(r.status) === 'accepted' && (
                          <button
                            type="button"
                            onClick={() => setActiveChatUserId(peerId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-900 dark:bg-teal-600 text-white"
                          >
                            <MessageSquare className="h-3 w-3" /> Message
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeChatUserId && (
            <form onSubmit={handleSendPrivateChat} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-teal-600 flex gap-2">
              <input
                type="text"
                required
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Write a private message to your accepted roommate match..."
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg">Send</button>
              <button type="button" onClick={() => setActiveChatUserId(null)} className="px-3 py-2 text-xs border rounded-lg">Cancel</button>
            </form>
          )}

          {/* Filters */}
          <div className="flex flex-wrap gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm">
            <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option value="All">All Cities</option>
              {cities.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
            <input type="number" placeholder="Max Budget (₹)" value={maxBudget} onChange={(e) => setMaxBudget(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums" />
            <select value={foodFilter} onChange={(e) => setFoodFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option value="All">Any Food Preference</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Eggetarian">Eggetarian</option>
              <option value="Flexible">Flexible</option>
            </select>
          </div>

          {loading ? (
            <div className="h-40 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ) : profiles.length === 0 ? (
            <div className="p-10 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-sm text-slate-500">No roommate profiles match these filters yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {profiles.map((mate) => {
                const isSelf = user && mate.user_id === user.id;
                return (
                  <div key={mate.id} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>{mate.preferred_city} · {mate.preferred_locality}</span>
                        <span className="font-mono-nums font-bold text-teal-700 dark:text-teal-400">
                          {mate.match_percentage}% Match
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                        {mate.display_name} <span className="text-sm font-normal text-slate-500">({mate.age_range})</span>
                      </h3>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                        {mate.occupation_status} · {mate.accommodation_type}
                      </p>
                      <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        {mate.room_sharing_pref} · {mate.food_preference} · Move-in {mate.move_in_date}
                      </div>
                      <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{mate.bio}</p>
                      <div className="mt-3 text-xs text-slate-500">
                        Lifestyle: {mate.lifestyle_prefs.join(' · ')}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-nums font-bold text-slate-900 dark:text-white">
                          {formatINR(mate.budget_min)} – {formatINR(mate.budget_max)} / mo
                        </span>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => handleReportProfile(mate.user_id)}
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-600"
                          >
                            <ShieldAlert className="h-3.5 w-3.5" /> Report
                          </button>
                        )}
                      </div>

                      {!isSelf && (
                        mate.connection ? (
                          <div className="flex items-center justify-between text-xs font-medium">
                            <span className="text-teal-700 dark:text-teal-400 uppercase">
                              Request {mate.connection.status}
                            </span>
                            {mate.connection.status === 'accepted' && (
                              <button
                                type="button"
                                onClick={() => setActiveChatUserId(mate.user_id)}
                                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white"
                              >
                                Message
                              </button>
                            )}
                            {mate.connection.status !== 'blocked' && (
                              <button
                                type="button"
                                onClick={() => handleRequestAction(mate.connection!.requestId, 'blocked')}
                                className="text-rose-600 hover:underline"
                              >
                                Block
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={introMsgs[mate.user_id] ?? ''}
                              onChange={(e) => setIntroMsgs((prev) => ({ ...prev, [mate.user_id]: e.target.value }))}
                              placeholder="Short intro..."
                              className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                            <button
                              type="button"
                              onClick={() => handleSendRequest(mate.user_id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-teal-600 text-white rounded-lg whitespace-nowrap"
                            >
                              Connect
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
