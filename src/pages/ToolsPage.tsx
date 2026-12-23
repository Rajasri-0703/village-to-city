import React, { useState, useEffect } from 'react';
import { Sparkles, Calculator, Compass, CheckSquare, Square, Plus, Trash2 } from 'lucide-react';
import type { CityInfo, LocationHint, PageId, Property, SettlementTask, User } from '../types';
import { apiFetch, formatINR, PROPERTY_TYPES } from '../lib/api';

interface ToolsPageProps {
  mode: 'ai-match' | 'cost-calculator' | 'settlement';
  user: User | null;
  cities: CityInfo[];
  allProperties: Property[];
  compareList: Property[];
  onSetCompareList: React.Dispatch<React.SetStateAction<Property[]>>;
  onOpenProperty: (id: number) => void;
  onNavigate: (page: PageId) => void;
}

interface CalcPropertyInput {
  label: string;
  isOwnerConfirmedRent: boolean;
  monthlyRent: number;
  securityDeposit: number;
  maintenance: number;
  electricity: number;
  water: number;
  internet: number;
  movingExpenses: number;
  transportEstimate: number;
  otherCharges: number;
}

const DEFAULT_CALC_SLOT: CalcPropertyInput = {
  label: 'Custom Option',
  isOwnerConfirmedRent: false,
  monthlyRent: 10000,
  securityDeposit: 20000,
  maintenance: 500,
  electricity: 1000,
  water: 250,
  internet: 600,
  movingExpenses: 2500,
  transportEstimate: 1200,
  otherCharges: 500,
};

export const ToolsPage: React.FC<ToolsPageProps> = ({
  mode,
  user,
  cities,
  allProperties,
  compareList,
  onSetCompareList,
  onOpenProperty,
  onNavigate,
}) => {
  // ---------------- AI WORK-TO-HOME STATE ----------------
  const [city, setCity] = useState('Bengaluru');
  const [workplaceName, setWorkplaceName] = useState('Manyata Tech Park');
  const [workplaceLat, setWorkplaceLat] = useState<number | undefined>(undefined);
  const [workplaceLng, setWorkplaceLng] = useState<number | undefined>(undefined);
  const [monthlyBudget, setMonthlyBudget] = useState('14000');
  const [preferredPropertyType, setPreferredPropertyType] = useState('Any');
  const [maxCommuteKm, setMaxCommuteKm] = useState('8');
  const [preferredTransport, setPreferredTransport] = useState('Metro');
  const [accommodationPref, setAccommodationPref] = useState('Quiet, Wi-Fi ready, low deposit');
  const [hubHints, setHubHints] = useState<LocationHint[]>([]);
  const [matchResult, setMatchResult] = useState<{
    engineMode: 'gemini_ai' | 'rule_based_fallback';
    fallbackReason?: string;
    matches: Array<{
      property: Property;
      matchScore: number;
      distanceKm: number;
      estimatedCommuteMins: number;
      reasons: string[];
      aiSummary?: string;
    }>;
  } | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);

  // ---------------- COST CALCULATOR STATE ----------------
  const [calcSlots, setCalcSlots] = useState<CalcPropertyInput[]>(() => {
    if (compareList.length > 0) {
      return compareList.slice(0, 3).map((p) => ({
        label: `${p.title.slice(0, 28)} (${p.locality})`,
        isOwnerConfirmedRent: true,
        monthlyRent: p.monthly_rent,
        securityDeposit: p.security_deposit,
        maintenance: p.maintenance_charges,
        electricity: p.electricity_estimate,
        water: p.water_charges,
        internet: p.internet_estimate,
        movingExpenses: 3000,
        transportEstimate: 1500,
        otherCharges: 0,
      }));
    }
    return [{ ...DEFAULT_CALC_SLOT, label: 'Option A' }];
  });

  useEffect(() => {
    if (compareList.length > 0) {
      setCalcSlots(
        compareList.slice(0, 3).map((p) => ({
          label: `${p.title.slice(0, 28)} (${p.locality})`,
          isOwnerConfirmedRent: true,
          monthlyRent: p.monthly_rent,
          securityDeposit: p.security_deposit,
          maintenance: p.maintenance_charges,
          electricity: p.electricity_estimate,
          water: p.water_charges,
          internet: p.internet_estimate,
          movingExpenses: 3000,
          transportEstimate: 1500,
          otherCharges: 0,
        }))
      );
    }
  }, [compareList]);

  // ---------------- SETTLEMENT PASSPORT STATE ----------------
  const [plan, setPlan] = useState<{ id: number; target_city: string; move_date: string; origin_town: string } | null>(null);
  const [tasks, setTasks] = useState<SettlementTask[]>([]);
  const [targetCity, setTargetCity] = useState('Bengaluru');
  const [moveDate, setMoveDate] = useState('2027-01-05');
  const [originTown, setOriginTown] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPhase, setNewTaskPhase] = useState<'before_moving' | 'first_week' | 'first_month'>('before_moving');
  const [settlementLoading, setSettlementLoading] = useState(false);

  useEffect(() => {
    if (mode === 'settlement' && user) {
      setSettlementLoading(true);
      apiFetch<{ plan: typeof plan; tasks: SettlementTask[] }>('/api/settlement')
        .then((res) => {
          setPlan(res.plan);
          setTasks(res.tasks);
          if (res.plan) {
            setTargetCity(res.plan.target_city);
            setMoveDate(res.plan.move_date);
            setOriginTown(res.plan.origin_town);
          }
        })
        .catch(() => {})
        .finally(() => setSettlementLoading(false));
    }
  }, [mode, user?.id]);

  useEffect(() => {
    if (mode !== 'ai-match' || workplaceName.trim().length < 2) {
      setHubHints([]);
      return;
    }
    const t = setTimeout(() => {
      apiFetch<{ locations: LocationHint[] }>(
        `/api/locations/search?q=${encodeURIComponent(workplaceName.trim())}&city=${encodeURIComponent(city)}`
      )
        .then((res) => setHubHints(res.locations))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [mode, workplaceName, city]);

  const handleRunAiMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setMatchLoading(true);
    try {
      const res = await apiFetch<typeof matchResult>('/api/ai/work-home-match', {
        method: 'POST',
        body: JSON.stringify({
          workplaceName,
          workplaceLat,
          workplaceLng,
          city,
          monthlyBudget: Number(monthlyBudget),
          preferredPropertyType,
          maxCommuteKm: Number(maxCommuteKm),
          preferredTransport,
          accommodationPref,
        }),
      });
      setMatchResult(res);
    } finally {
      setMatchLoading(false);
    }
  };

  const handleCreateOrUpdatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    const res = await apiFetch<{ plan: typeof plan; tasks: SettlementTask[] }>('/api/settlement/plan', {
      method: 'POST',
      body: JSON.stringify({ targetCity, moveDate, originTown }),
    });
    setPlan(res.plan);
    setTasks(res.tasks);
  };

  const handleToggleTask = async (taskId: number) => {
    const res = await apiFetch<{ is_completed: number }>(`/api/settlement/tasks/${taskId}`, { method: 'PATCH' });
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, is_completed: res.is_completed } : t)));
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const res = await apiFetch<{ id: number }>('/api/settlement/tasks', {
      method: 'POST',
      body: JSON.stringify({ phase: newTaskPhase, title: newTaskTitle.trim(), description: '' }),
    });
    setTasks((prev) => [
      ...prev,
      {
        id: res.id,
        plan_id: plan?.id ?? 0,
        phase: newTaskPhase,
        title: newTaskTitle.trim(),
        description: '',
        is_completed: 0,
        sort_order: 99,
        completed_at: null,
      },
    ]);
    setNewTaskTitle('');
  };

  const handleDeleteTask = async (taskId: number) => {
    await apiFetch(`/api/settlement/tasks/${taskId}`, { method: 'DELETE' });
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  // ---------------- RENDER ----------------
  if (mode === 'ai-match') {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-teal-600" />
            <span>AI Work-to-Home Matching</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Ranks real properties in our database by rent fit, exact commute distance, transport mode, furnishing, and trust verification.
          </p>
        </div>

        <form onSubmit={handleRunAiMatch} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Target City</label>
              <select
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setWorkplaceLat(undefined);
                  setWorkplaceLng(undefined);
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="relative">
              <label className="block text-xs font-medium text-slate-500 mb-1">Workplace or College Location</label>
              <input
                type="text"
                required
                value={workplaceName}
                onChange={(e) => {
                  setWorkplaceName(e.target.value);
                  setWorkplaceLat(undefined);
                  setWorkplaceLng(undefined);
                }}
                placeholder="e.g., Manyata Tech Park, IIT Madras..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              {hubHints.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 z-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg text-xs">
                  {hubHints.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        setWorkplaceName(h.name);
                        setWorkplaceLat(h.latitude);
                        setWorkplaceLng(h.longitude);
                        setHubHints([]);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {h.name} ({h.city})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Monthly Rental Budget (₹)</label>
              <input
                type="number"
                required
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Preferred Property Type</label>
              <select value={preferredPropertyType} onChange={(e) => setPreferredPropertyType(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                <option value="Any">Any Property Type</option>
                {PROPERTY_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Max Commute Distance (km)</label>
              <select value={maxCommuteKm} onChange={(e) => setMaxCommuteKm(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                <option value="2">Up to 2 km</option>
                <option value="5">Up to 5 km</option>
                <option value="8">Up to 8 km</option>
                <option value="12">Up to 12 km</option>
                <option value="20">Up to 20 km</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Preferred Transport</label>
              <select value={preferredTransport} onChange={(e) => setPreferredTransport(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                <option>Metro</option>
                <option>Bus</option>
                <option>Two-Wheeler</option>
                <option>Walking</option>
                <option>Bicycle</option>
                <option>Cab</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <input
              type="text"
              value={accommodationPref}
              onChange={(e) => setAccommodationPref(e.target.value)}
              placeholder="Accommodation preferences (e.g., quiet for study, vegetarian tiffin, Wi-Fi)"
              className="flex-1 min-w-[260px] px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button type="submit" disabled={matchLoading} className="px-6 py-2.5 text-sm font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-500">
              {matchLoading ? 'Matching Homes...' : 'Find My Best Matches'}
            </button>
          </div>
        </form>

        {matchResult && (
          <div className="space-y-4">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Engine: <strong>{matchResult.engineMode === 'gemini_ai' ? 'Gemini AI + Database Scoring' : 'Transparent Database Rule-Based Engine'}</strong>
              {matchResult.fallbackReason ? ` · ${matchResult.fallbackReason}` : ''}
            </div>

            {matchResult.matches.length === 0 ? (
              <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
                No available listings found in {city} yet. Try another city or browse all listings.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {matchResult.matches.map((m) => (
                  <div key={m.property.id} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono-nums text-lg font-extrabold text-teal-700 dark:text-teal-400">
                          {m.matchScore}% Match
                        </span>
                        <span className="font-mono-nums text-xs text-slate-500">
                          {m.distanceKm} km · ~{m.estimatedCommuteMins} min ({preferredTransport})
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                        {m.property.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {m.property.locality}, {m.property.city} · {m.property.property_type} · {formatINR(m.property.monthly_rent)}/mo
                      </p>
                      <ul className="mt-3 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {m.reasons.map((r, i) => (
                          <li key={i}>· {r}</li>
                        ))}
                      </ul>
                      {m.aiSummary && (
                        <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 italic">
                          {m.aiSummary}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProperty(m.property.id)}
                      className="self-start px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg"
                    >
                      Inspect Property
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'cost-calculator') {
    const updateSlot = (index: number, field: keyof CalcPropertyInput, value: string | number | boolean) => {
      setCalcSlots((prev) =>
        prev.map((slot, idx) => (idx === index ? { ...slot, [field]: value } : slot))
      );
    };

    const loadDbPropertyIntoSlot = (index: number, propId: number) => {
      const prop = allProperties.find((p) => p.id === propId);
      if (!prop) return;
      setCalcSlots((prev) =>
        prev.map((slot, idx) =>
          idx === index
            ? {
                ...slot,
                label: `${prop.title.slice(0, 26)} (${prop.locality})`,
                isOwnerConfirmedRent: true,
                monthlyRent: prop.monthly_rent,
                securityDeposit: prop.security_deposit,
                maintenance: prop.maintenance_charges,
                electricity: prop.electricity_estimate,
                water: prop.water_charges,
                internet: prop.internet_estimate,
              }
            : slot
        )
      );
    };

    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calculator className="h-6 w-6 text-teal-600" />
              <span>True Move-in Cost Calculator</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Compare up to 3 properties side-by-side with clear separation between owner-confirmed terms and estimated living expenses.
            </p>
          </div>
          {calcSlots.length < 3 && (
            <button
              type="button"
              onClick={() =>
                setCalcSlots((prev) => [
                  ...prev,
                  { ...DEFAULT_CALC_SLOT, label: `Option ${String.fromCharCode(65 + prev.length)}` },
                ])
              }
              className="px-4 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg"
            >
              + Add Comparison Property ({calcSlots.length}/3)
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {calcSlots.map((slot, idx) => {
            const initialMoveIn = slot.monthlyRent + slot.securityDeposit + slot.maintenance + slot.movingExpenses + slot.otherCharges;
            const monthlyLiving = slot.monthlyRent + slot.maintenance + slot.electricity + slot.water + slot.internet + slot.transportEstimate;
            const firstMonthBudget = initialMoveIn + slot.electricity + slot.water + slot.internet + slot.transportEstimate;

            return (
              <div key={idx} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={slot.label}
                    onChange={(e) => updateSlot(idx, 'label', e.target.value)}
                    className="font-display font-bold text-base bg-transparent border-b border-slate-200 dark:border-slate-700 pb-1 flex-1"
                  />
                  {calcSlots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCalcSlots((prev) => prev.filter((_, i) => i !== idx));
                        onSetCompareList((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Load from Listed Properties</label>
                  <select
                    onChange={(e) => loadDbPropertyIntoSlot(idx, Number(e.target.value))}
                    defaultValue=""
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="" disabled>
                      Choose a property...
                    </option>
                    {allProperties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.city} — {p.title.slice(0, 34)} ({formatINR(p.monthly_rent)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">
                    {slot.isOwnerConfirmedRent ? 'Owner-Confirmed Charges' : 'Base Rent & Deposit (User Entered)'}
                  </div>
                  {[
                    ['Monthly Rent (₹)', 'monthlyRent'],
                    ['Security Deposit (₹)', 'securityDeposit'],
                    ['Maintenance (₹/mo)', 'maintenance'],
                  ].map(([lbl, key]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <label className="text-slate-600 dark:text-slate-400">{lbl}</label>
                      <input
                        type="number"
                        value={Number(slot[key as keyof CalcPropertyInput])}
                        onChange={(e) => updateSlot(idx, key as keyof CalcPropertyInput, Number(e.target.value) || 0)}
                        className="w-28 px-2 py-1 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                      />
                    </div>
                  ))}

                  <div className="font-semibold text-slate-700 dark:text-slate-300 pt-2">Estimated Monthly &amp; Moving Costs</div>
                  {[
                    ['Electricity Estimate (₹/mo)', 'electricity'],
                    ['Water Charges (₹/mo)', 'water'],
                    ['Internet Estimate (₹/mo)', 'internet'],
                    ['Commute / Transport (₹/mo)', 'transportEstimate'],
                    ['One-time Moving Expenses (₹)', 'movingExpenses'],
                    ['Other Disclosed Charges (₹)', 'otherCharges'],
                  ].map(([lbl, key]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <label className="text-slate-600 dark:text-slate-400">{lbl}</label>
                      <input
                        type="number"
                        value={Number(slot[key as keyof CalcPropertyInput])}
                        onChange={(e) => updateSlot(idx, key as keyof CalcPropertyInput, Number(e.target.value) || 0)}
                        className="w-28 px-2 py-1 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                      />
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">1. Total Initial Move-in Cost</span>
                    <span className="font-mono-nums font-bold text-slate-900 dark:text-white">{formatINR(initialMoveIn)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">2. Est. Monthly Living Cost</span>
                    <span className="font-mono-nums font-bold text-slate-900 dark:text-white">{formatINR(monthlyLiving)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-semibold text-teal-700 dark:text-teal-400">3. First-Month Total Budget</span>
                    <span className="font-mono-nums font-extrabold text-teal-700 dark:text-teal-400">{formatINR(firstMonthBudget)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------- SETTLEMENT PASSPORT (MY FIRST 30 DAYS) ----------------
  const completedCount = tasks.filter((t) => t.is_completed === 1).length;
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Compass className="h-6 w-6 text-teal-600" />
            <span>OoruToCity – My First 30 Days</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Your personalized Settlement Passport covering Before Moving, First Week, and First Month milestones.
          </p>
        </div>

        {plan && (
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-w-[240px]">
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span>Settlement Passport Progress</span>
              <span className="font-mono-nums text-teal-700 dark:text-teal-400">
                {completedCount}/{tasks.length} ({progressPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-teal-600 transition-all" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}
      </div>

      {!user ? (
        <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <h2 className="font-display text-xl font-bold">Sign In to Save Your Settlement Passport</h2>
          <p className="text-sm text-slate-500 max-w-lg mx-auto">
            Create a free seeker account so your moving checklist, target city, and completed milestones persist across sessions.
          </p>
          <button type="button" onClick={() => onNavigate('login')} className="px-5 py-2.5 text-sm font-semibold bg-teal-600 text-white rounded-lg">
            Sign In / Register
          </button>
        </div>
      ) : (
        <>
          <form onSubmit={handleCreateOrUpdatePlan} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Destination City</label>
              <select value={targetCity} onChange={(e) => setTargetCity(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                {cities.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Moving From (Town / Village)</label>
              <input type="text" value={originTown} onChange={(e) => setOriginTown(e.target.value)} placeholder="e.g. Tumakuru" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Target Move Date</label>
              <input type="date" required value={moveDate} onChange={(e) => setMoveDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            </div>
            <button type="submit" className="py-2.5 px-4 text-xs font-semibold bg-slate-900 dark:bg-teal-600 text-white rounded-lg">
              {plan ? 'Update Settlement Plan' : 'Generate My 30-Day Plan'}
            </button>
          </form>

          {settlementLoading ? (
            <div className="h-40 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ) : plan ? (
            <>
              <form onSubmit={handleAddTask} className="flex flex-wrap gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm">
                <select value={newTaskPhase} onChange={(e) => setNewTaskPhase(e.target.value as typeof newTaskPhase)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <option value="before_moving">Before Moving</option>
                  <option value="first_week">First Week</option>
                  <option value="first_month">First Month</option>
                </select>
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add custom relocation task (e.g., Transfer gas connection, buy metro card)..."
                  className="flex-1 min-w-[240px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-teal-600 text-white rounded-lg">
                  <Plus className="h-4 w-4" /> Add Task
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { key: 'before_moving', title: '01. Before Moving' },
                  { key: 'first_week', title: '02. First Week' },
                  { key: 'first_month', title: '03. First Month' },
                ].map((phase) => {
                  const phaseTasks = tasks.filter((t) => t.phase === phase.key);
                  return (
                    <div key={phase.key} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                      <h2 className="font-display font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                        {phase.title}
                      </h2>
                      <div className="space-y-2.5">
                        {phaseTasks.map((task) => (
                          <div key={task.id} className="flex items-start justify-between gap-2 text-sm">
                            <button
                              type="button"
                              onClick={() => handleToggleTask(task.id)}
                              className="flex items-start gap-2.5 text-left flex-1"
                            >
                              {task.is_completed === 1 ? (
                                <CheckSquare className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                              ) : (
                                <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <div className={task.is_completed === 1 ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100 font-medium'}>
                                  {task.title}
                                </div>
                                {task.description && (
                                  <div className="text-xs text-slate-500 mt-0.5">{task.description}</div>
                                )}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              aria-label="Delete task"
                              className="text-slate-400 hover:text-rose-600 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
};
