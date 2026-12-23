export type UserRole = 'seeker' | 'owner' | 'admin';

export type PageId =
  | 'home'
  | 'search'
  | 'map-search'
  | 'property-details'
  | 'add-property'
  | 'owner-dashboard'
  | 'seeker-dashboard'
  | 'roommates'
  | 'roommate-profile'
  | 'cities'
  | 'cost-calculator'
  | 'settlement'
  | 'ai-match'
  | 'services'
  | 'enquiries'
  | 'messages'
  | 'notifications'
  | 'admin'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  phone: string;
}

export type VerificationStatus =
  | 'unverified'
  | 'identity_submitted'
  | 'documents_under_review'
  | 'location_reviewed'
  | 'availability_confirmed'
  | 'verified';

export interface Property {
  id: number;
  owner_id: number;
  title: string;
  property_type: string;
  state: string;
  city: string;
  locality: string;
  pin_code: string;
  landmark: string;
  latitude: number;
  longitude: number;
  exact_address_private: string;
  share_exact_address: number;
  monthly_rent: number;
  security_deposit: number;
  maintenance_charges: number;
  electricity_estimate: number;
  water_charges: number;
  internet_estimate: number;
  available_from: string;
  bedrooms: number;
  bathrooms: number;
  furnishing_status: string;
  water_availability: string;
  electricity_details: string;
  parking: number;
  wifi: number;
  food_availability: string;
  gender_preference: string;
  tenant_preference: string;
  restrictions: string;
  description: string;
  owner_contact_name: string;
  owner_contact_phone: string;
  status: 'available' | 'occupied';
  verification_status: VerificationStatus;
  views_count: number;
  primary_image?: string | null;
  image_count?: number;
  video_count?: number;
  is_favourite?: boolean;
  distance_km?: number | null;
  nearest_hub_label?: string | null;
  created_at: string;
}

export interface CityInfo {
  id: number;
  name: string;
  state: string;
  latitude: number;
  longitude: number;
  overview: string;
  transport_info: string;
  educational_institutions: string;
  employment_hubs: string;
  essential_facilities: string;
  popular_localities: string[];
  available_count: number;
  avg_rent: number | null;
  min_rent: number | null;
}

export interface LocationHint {
  id: number;
  name: string;
  city: string;
  state: string;
  pin_code: string;
  category: string;
  latitude: number;
  longitude: number;
}

export interface RoommateProfile {
  id: number;
  user_id: number;
  display_name: string;
  age_range: string;
  occupation_status: string;
  preferred_city: string;
  preferred_locality: string;
  budget_min: number;
  budget_max: number;
  move_in_date: string;
  room_sharing_pref: string;
  food_preference: string;
  lifestyle_prefs: string[];
  accommodation_type: string;
  bio: string;
  match_percentage: number;
  connection: {
    status: 'pending' | 'accepted' | 'rejected' | 'blocked';
    direction: 'sent' | 'received';
    requestId: number;
  } | null;
}

export interface ServiceListing {
  id: number;
  provider_id: number;
  title: string;
  description: string;
  price_range: string;
  service_areas: string;
  is_sponsored: number;
  business_name: string;
  category: string;
  city: string;
  locality: string;
  contact_phone: string;
  contact_email: string;
  is_verified: number;
  rating: number;
}

export interface SettlementTask {
  id: number;
  plan_id: number;
  phase: 'before_moving' | 'first_week' | 'first_month';
  title: string;
  description: string;
  is_completed: number;
  sort_order: number;
  completed_at: string | null;
}
