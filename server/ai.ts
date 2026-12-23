import { GoogleGenAI } from '@google/genai';

export interface MatchInput {
  workplaceName: string;
  workplaceLat: number;
  workplaceLng: number;
  city: string;
  monthlyBudget: number;
  preferredPropertyType: string;
  maxCommuteKm: number;
  preferredTransport: string;
  accommodationPref: string;
}

export interface PropertyCandidate {
  id: number;
  title: string;
  property_type: string;
  city: string;
  locality: string;
  pin_code: string;
  landmark: string;
  latitude: number;
  longitude: number;
  monthly_rent: number;
  security_deposit: number;
  maintenance_charges: number;
  available_from: string;
  bedrooms: number;
  furnishing_status: string;
  parking: number;
  wifi: number;
  food_availability: string;
  tenant_preference: string;
  verification_status: string;
  primary_image?: string | null;
}

export interface ScoredMatch {
  property: PropertyCandidate;
  matchScore: number;
  distanceKm: number;
  estimatedCommuteMins: number;
  reasons: string[];
  aiSummary?: string;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function estimateCommuteMinutes(distanceKm: number, transport: string): number {
  const speedsKmh: Record<string, number> = {
    Walking: 4.5,
    Bicycle: 14,
    'Two-Wheeler': 26,
    Metro: 32,
    Bus: 18,
    Cab: 22,
  };
  const speed = speedsKmh[transport] ?? 20;
  const overhead = transport === 'Metro' ? 10 : transport === 'Bus' ? 8 : 3;
  return Math.max(5, Math.round((distanceKm / speed) * 60 + overhead));
}

export function computeRuleBasedMatches(
  input: MatchInput,
  candidates: PropertyCandidate[]
): ScoredMatch[] {
  const scored = candidates.map((prop) => {
    const distanceKm = haversineKm(
      input.workplaceLat,
      input.workplaceLng,
      prop.latitude,
      prop.longitude
    );
    const estimatedCommuteMins = estimateCommuteMinutes(distanceKm, input.preferredTransport);
    const reasons: string[] = [];

    // 1. Rent affordability (35 pts)
    let rentScore = 0;
    if (prop.monthly_rent <= input.monthlyBudget * 0.85) {
      rentScore = 35;
      reasons.push(`Well within your Rs ${input.monthlyBudget.toLocaleString('en-IN')} monthly budget`);
    } else if (prop.monthly_rent <= input.monthlyBudget) {
      rentScore = 30;
      reasons.push(`Fits within your Rs ${input.monthlyBudget.toLocaleString('en-IN')} budget`);
    } else if (prop.monthly_rent <= input.monthlyBudget * 1.15) {
      rentScore = 16;
      reasons.push(`Slightly above budget (Rs ${prop.monthly_rent.toLocaleString('en-IN')}/mo)`);
    } else {
      rentScore = 4;
    }

    // 2. Distance & Commute (30 pts)
    let distScore = 0;
    if (distanceKm <= input.maxCommuteKm * 0.5) {
      distScore = 30;
      reasons.push(`Only ${distanceKm} km from ${input.workplaceName} (~${estimatedCommuteMins} min by ${input.preferredTransport})`);
    } else if (distanceKm <= input.maxCommuteKm) {
      distScore = 24;
      reasons.push(`Within your ${input.maxCommuteKm} km commute radius (${distanceKm} km away)`);
    } else if (distanceKm <= input.maxCommuteKm * 1.5) {
      distScore = 12;
      reasons.push(`${distanceKm} km from workplace (~${estimatedCommuteMins} min commute)`);
    } else {
      distScore = 2;
    }

    // 3. Property type & accommodation preference (15 pts)
    let typeScore = 6;
    if (
      !input.preferredPropertyType ||
      input.preferredPropertyType === 'Any' ||
      prop.property_type === input.preferredPropertyType
    ) {
      typeScore = 15;
      if (input.preferredPropertyType && input.preferredPropertyType !== 'Any') {
        reasons.push(`Matches your preferred ${prop.property_type} format`);
      }
    }

    // 4. Amenities & Furnishing (10 pts)
    let amenityScore = 0;
    if (prop.wifi === 1) amenityScore += 3;
    if (prop.parking === 1) amenityScore += 2;
    if (prop.furnishing_status === 'Fully Furnished') {
      amenityScore += 5;
      reasons.push('Fully furnished for easy move-in');
    } else if (prop.furnishing_status === 'Semi-Furnished') {
      amenityScore += 3;
    }

    // 5. Verification Trust (10 pts)
    let trustScore = 2;
    if (prop.verification_status === 'verified') {
      trustScore = 10;
      reasons.push('OoruToCity Trust verified checks completed');
    } else if (
      prop.verification_status === 'availability_confirmed' ||
      prop.verification_status === 'location_reviewed'
    ) {
      trustScore = 6;
      reasons.push('Location and owner identity reviewed');
    }

    const total = Math.min(99, Math.max(15, Math.round(rentScore + distScore + typeScore + amenityScore + trustScore)));
    return {
      property: prop,
      matchScore: total,
      distanceKm,
      estimatedCommuteMins,
      reasons: reasons.slice(0, 4),
    };
  });

  return scored.sort((a, b) => b.matchScore - a.matchScore).slice(0, 8);
}

export async function enhanceMatchesWithGemini(
  input: MatchInput,
  topMatches: ScoredMatch[]
): Promise<{
  matches: ScoredMatch[];
  engineMode: 'gemini_ai' | 'rule_based_fallback';
  fallbackReason?: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || topMatches.length === 0) {
    return {
      matches: topMatches,
      engineMode: 'rule_based_fallback',
      fallbackReason: !apiKey || apiKey === 'MY_GEMINI_API_KEY'
        ? 'Gemini API key is not configured; using transparent database rule-based scoring.'
        : 'No matching properties found to analyze.',
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const summaryPayload = topMatches.slice(0, 5).map((m) => ({
      propertyId: m.property.id,
      title: m.property.title,
      locality: m.property.locality,
      type: m.property.property_type,
      rent: m.property.monthly_rent,
      distanceKm: m.distanceKm,
      commuteMins: m.estimatedCommuteMins,
      furnishing: m.property.furnishing_status,
      verification: m.property.verification_status,
      ruleScore: m.matchScore,
    }));

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      system_instruction:
        'You are a practical Indian relocation advisor for OoruToCity. Given real property records and calculated distances, provide concise, honest 1-sentence relocation insights per propertyId without inventing amenities or claiming any property is guaranteed.',
      input: JSON.stringify({
        seekerNeeds: {
          workplace: input.workplaceName,
          city: input.city,
          budgetINR: input.monthlyBudget,
          maxCommuteKm: input.maxCommuteKm,
          transport: input.preferredTransport,
          preference: input.accommodationPref,
        },
        candidates: summaryPayload,
      }),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            insights: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  propertyId: { type: 'integer' },
                  summary: { type: 'string' },
                },
                required: ['propertyId', 'summary'],
              },
            },
          },
          required: ['insights'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return {
        matches: topMatches,
        engineMode: 'rule_based_fallback',
        fallbackReason: 'AI service returned empty response; using rule-based scores.',
      };
    }

    const parsed = JSON.parse(rawText) as {
      insights?: Array<{ propertyId: number; summary: string }>;
    };
    const insightMap = new Map<number, string>();
    for (const item of parsed.insights ?? []) {
      if (item.propertyId && item.summary) {
        insightMap.set(item.propertyId, item.summary);
      }
    }

    const enriched = topMatches.map((m) => ({
      ...m,
      aiSummary: insightMap.get(m.property.id) || undefined,
    }));

    return {
      matches: enriched,
      engineMode: 'gemini_ai',
    };
  } catch (err) {
    console.error('Gemini AI matching fallback triggered:', err);
    return {
      matches: topMatches,
      engineMode: 'rule_based_fallback',
      fallbackReason: 'AI service temporarily unavailable; showing transparent database rule-based recommendations.',
    };
  }
}
