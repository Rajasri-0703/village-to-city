import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'oorutocity.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('seeker', 'owner', 'admin')),
      phone TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      age_range TEXT DEFAULT '',
      occupation TEXT DEFAULT '',
      origin_town TEXT DEFAULT '',
      preferred_city TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      move_in_date TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS owner_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      government_id_type TEXT DEFAULT '',
      ownership_doc_ref TEXT DEFAULT '',
      preferred_contact_hours TEXT DEFAULT '9 AM - 7 PM',
      verified_identity INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      state TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      overview TEXT NOT NULL,
      transport_info TEXT NOT NULL,
      educational_institutions TEXT NOT NULL,
      employment_hubs TEXT NOT NULL,
      essential_facilities TEXT NOT NULL,
      popular_localities_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS localities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      nearby_landmarks_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pin_code TEXT DEFAULT '',
      category TEXT NOT NULL CHECK(category IN ('it_park', 'college', 'university', 'metro', 'bus', 'railway', 'hospital', 'market', 'landmark')),
      latitude REAL NOT NULL,
      longitude REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK(property_type IN ('Independent House', 'Apartment', 'Single Room', 'Shared Room', 'PG Accommodation', 'Hostel', 'Studio Apartment', 'Family Accommodation')),
      state TEXT NOT NULL,
      city TEXT NOT NULL,
      locality TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      landmark TEXT DEFAULT '',
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      exact_address_private TEXT NOT NULL DEFAULT '',
      share_exact_address INTEGER NOT NULL DEFAULT 0,
      monthly_rent INTEGER NOT NULL,
      security_deposit INTEGER NOT NULL DEFAULT 0,
      maintenance_charges INTEGER NOT NULL DEFAULT 0,
      electricity_estimate INTEGER NOT NULL DEFAULT 1200,
      water_charges INTEGER NOT NULL DEFAULT 300,
      internet_estimate INTEGER NOT NULL DEFAULT 600,
      available_from TEXT NOT NULL,
      bedrooms INTEGER NOT NULL DEFAULT 1,
      bathrooms INTEGER NOT NULL DEFAULT 1,
      furnishing_status TEXT NOT NULL CHECK(furnishing_status IN ('Unfurnished', 'Semi-Furnished', 'Fully Furnished')),
      water_availability TEXT NOT NULL DEFAULT '24x7 Corporation + Borewell',
      electricity_details TEXT NOT NULL DEFAULT 'Separate meter, BESCOM/State grid',
      parking INTEGER NOT NULL DEFAULT 0,
      wifi INTEGER NOT NULL DEFAULT 0,
      food_availability TEXT NOT NULL DEFAULT 'Not Included',
      gender_preference TEXT NOT NULL DEFAULT 'Any',
      tenant_preference TEXT NOT NULL DEFAULT 'Students & Working Professionals',
      restrictions TEXT DEFAULT 'Standard society rules apply',
      description TEXT NOT NULL,
      owner_contact_name TEXT NOT NULL,
      owner_contact_phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'occupied')),
      verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_status IN ('unverified', 'identity_submitted', 'documents_under_review', 'location_reviewed', 'availability_confirmed', 'verified')),
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS property_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      caption TEXT DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS property_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      video_type TEXT NOT NULL DEFAULT 'walkthrough' CHECK(video_type IN ('walkthrough', 'room', 'amenities')),
      title TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS property_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL UNIQUE REFERENCES properties(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'unverified',
      identity_checked INTEGER NOT NULL DEFAULT 0,
      ownership_checked INTEGER NOT NULL DEFAULT 0,
      location_checked INTEGER NOT NULL DEFAULT 0,
      rent_deposit_checked INTEGER NOT NULL DEFAULT 0,
      media_checked INTEGER NOT NULL DEFAULT 0,
      availability_checked INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      reviewed_by INTEGER REFERENCES users(id),
      reviewed_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS amenities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL DEFAULT 'general'
    );

    CREATE TABLE IF NOT EXISTS property_amenities (
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      amenity_id INTEGER NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
      PRIMARY KEY (property_id, amenity_id)
    );

    CREATE TABLE IF NOT EXISTS favourites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, property_id)
    );

    CREATE TABLE IF NOT EXISTS roommate_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL,
      age_range TEXT NOT NULL,
      occupation_status TEXT NOT NULL,
      preferred_city TEXT NOT NULL,
      preferred_locality TEXT NOT NULL,
      budget_min INTEGER NOT NULL,
      budget_max INTEGER NOT NULL,
      move_in_date TEXT NOT NULL,
      room_sharing_pref TEXT NOT NULL,
      food_preference TEXT NOT NULL,
      lifestyle_prefs_json TEXT NOT NULL DEFAULT '[]',
      accommodation_type TEXT NOT NULL,
      bio TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roommate_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected', 'blocked')),
      intro_message TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(sender_user_id, receiver_user_id)
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      seeker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      preferred_move_in TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'responded', 'shortlisted', 'cancelled', 'closed')),
      owner_reply TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS property_visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      seeker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      visit_date TEXT NOT NULL,
      visit_time_slot TEXT NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested', 'confirmed', 'rejected', 'completed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      seeker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      move_in_date TEXT NOT NULL,
      monthly_rent INTEGER NOT NULL,
      deposit_amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
      context_type TEXT NOT NULL DEFAULT 'enquiry' CHECK(context_type IN ('enquiry', 'roommate', 'direct')),
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settlement_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      target_city TEXT NOT NULL,
      move_date TEXT NOT NULL,
      origin_town TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settlement_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL REFERENCES settlement_plans(id) ON DELETE CASCADE,
      phase TEXT NOT NULL CHECK(phase IN ('before_moving', 'first_week', 'first_month')),
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      is_completed INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS service_providers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      business_name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('packers_movers', 'furniture_rental', 'internet', 'cleaning', 'laundry', 'local_transport', 'household')),
      city TEXT NOT NULL,
      locality TEXT DEFAULT '',
      contact_phone TEXT NOT NULL,
      contact_email TEXT DEFAULT '',
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_sponsored INTEGER NOT NULL DEFAULT 0,
      rating REAL NOT NULL DEFAULT 4.5,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS service_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_id INTEGER NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      price_range TEXT NOT NULL,
      service_areas TEXT NOT NULL,
      is_sponsored INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL CHECK(target_type IN ('property', 'service')),
      target_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL CHECK(target_type IN ('property', 'roommate', 'user', 'service')),
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'reviewed', 'resolved', 'dismissed')),
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_page TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_properties_city_status ON properties(city, status);
    CREATE INDEX IF NOT EXISTS idx_properties_rent ON properties(monthly_rent);
    CREATE INDEX IF NOT EXISTS idx_properties_coords ON properties(latitude, longitude);
    CREATE INDEX IF NOT EXISTS idx_enquiries_seeker ON enquiries(seeker_id);
    CREATE INDEX IF NOT EXISTS idx_enquiries_owner ON enquiries(owner_id);
    CREATE INDEX IF NOT EXISTS idx_messages_participants ON messages(sender_id, receiver_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const cityCount = db.prepare('SELECT COUNT(*) AS count FROM cities').get() as { count: number };
  if (cityCount.count > 0) {
    return;
  }

  const citiesSeed = [
    {
      name: 'Bengaluru',
      state: 'Karnataka',
      lat: 12.9716,
      lng: 77.5946,
      overview: 'India’s primary technology and startup corridor with tree-lined residential layouts, active metro lines, and diverse student and engineering neighbourhoods.',
      transport: 'Namma Metro (Purple, Green & Yellow corridors), BMTC Volvo & Feeder buses, Outer Ring Road shuttles.',
      edu: 'IISc Bengaluru, IIM Bangalore, Christ University, PES University, RVCE, MS Ramaiah.',
      hubs: 'Manyata Tech Park, Electronic City, Whitefield ITPL, Outer Ring Road (Bellandur-Marathahalli), Koramangala.',
      facilities: 'St. John’s, Manipal, Apollo hospitals; Indira Canteens, local wet markets, and 24x7 co-working clusters.',
      localities: ['BTM Layout', 'HSR Layout', 'Indiranagar', 'Koramangala', 'Whitefield', 'Marathahalli', 'Electronic City', 'Yelahanka', 'Malleshwaram']
    },
    {
      name: 'Hyderabad',
      state: 'Telangana',
      lat: 17.385,
      lng: 78.4867,
      overview: 'Fast-growing IT, pharma, and education hub known for spacious gated communities, comparatively moderate rents, and strong metro connectivity.',
      transport: 'Hyderabad Metro Rail (Red, Blue & Green lines), TSRTC buses, MMTS suburban rail, Outer Ring Road.',
      edu: 'IIIT Hyderabad, University of Hyderabad, Osmania University, ISB, JNTU Hyderabad.',
      hubs: 'HITEC City, Gachibowli Financial District, Madhapur, Kondapur, Genome Valley.',
      facilities: 'AIG Hospitals, Apollo Jubilee Hills, Yashoda Hospitals, Rythu Bazaars, and KBR Park.',
      localities: ['Madhapur', 'Gachibowli', 'Kondapur', 'Kukatpally', 'Ameerpet', 'Begumpet', 'Miyapur', 'Manikonda']
    },
    {
      name: 'Pune',
      state: 'Maharashtra',
      lat: 18.5204,
      lng: 73.8567,
      overview: 'Major university town and automotive/IT centre welcoming thousands of students and early-career engineers from Maharashtra and across India.',
      transport: 'Pune Metro (Aqua & Purple lines), PMPML buses, suburban local trains to Lonavala.',
      edu: 'Savitribai Phule Pune University, COEP Technological University, Symbiosis, MIT-WPU, Fergusson College.',
      hubs: 'Hinjewadi Rajiv Gandhi Infotech Park, Magarpatta Cybercity, Kharadi EON IT Park, Baner.',
      facilities: 'Ruby Hall Clinic, Sahyadri Hospitals, Tulshibaug, FC Road student markets.',
      localities: ['Hinjewadi', 'Wakad', 'Kothrud', 'Viman Nagar', 'Kharadi', 'Baner', 'Shivajinagar', 'Karve Nagar']
    },
    {
      name: 'Chennai',
      state: 'Tamil Nadu',
      lat: 13.0827,
      lng: 80.2707,
      overview: 'Coastal metropolitan hub for SaaS, automotive manufacturing, healthcare, and classical higher education with dependable suburban rail.',
      transport: 'Chennai Metro, MRTS elevated rail, Suburban EMU trains, MTC bus network.',
      edu: 'IIT Madras, Anna University, Loyola College, Stella Maris, Madras Christian College.',
      hubs: 'OMR IT Corridor (Taramani to Siruseri), Guindy Industrial Estate, DLF IT Park Porur, Ambattur.',
      facilities: 'Apollo Greams Road, MIOT, Government General Hospital, T. Nagar & Koyambedu markets.',
      localities: ['Velachery', 'Adyar', 'Thoraipakkam', 'T. Nagar', 'Guindy', 'Anna Nagar', 'Porur', 'Tambaram']
    },
    {
      name: 'Mumbai',
      state: 'Maharashtra',
      lat: 19.076,
      lng: 72.8777,
      overview: 'India’s financial and media capital with high-frequency suburban rail, compact apartments, and bustling neighbourhood transit hubs.',
      transport: 'Western, Central & Harbour Local Railways, Mumbai Metro Lines 1/2A/7/3, BEST buses.',
      edu: 'IIT Bombay, University of Mumbai, VJTI, NMIMS, St. Xavier’s College, TISS.',
      hubs: 'Bandra Kurla Complex (BKC), Lower Parel, Powai Hiranandani, Andheri SEEPZ, Navi Mumbai Airoli.',
      facilities: 'KEM, Lilavati, Kokilaben Dhirubhai Ambani hospitals, Dadar & Crawford markets.',
      localities: ['Andheri West', 'Powai', 'Ghatkopar', 'Dadar', 'Thane West', 'Vashi', 'Kandivali', 'Chembur']
    },
    {
      name: 'Delhi',
      state: 'Delhi',
      lat: 28.6139,
      lng: 77.209,
      overview: 'National capital combining central universities, civil-services coaching districts, government institutions, and deep Delhi Metro coverage.',
      transport: 'Delhi Metro (12 lines), DTC electric buses, Ring Rail, ISBT Kashmere Gate & Anand Vihar.',
      edu: 'University of Delhi (North & South Campus), JNU, IIT Delhi, Jamia Millia Islamia, DTU.',
      hubs: 'Connaught Place, Nehru Place, Okhla Industrial Area, Saket District Centre, Netaji Subhash Place.',
      facilities: 'AIIMS, Safdarjung, Apollo Indraprastha, Sarojini Nagar, INA & Laxmi Nagar student hubs.',
      localities: ['Mukherjee Nagar', 'Laxmi Nagar', 'Kamla Nagar', 'Malviya Nagar', 'Dwarka', 'Rohini', 'Lajpat Nagar', 'Saket']
    },
    {
      name: 'Kolkata',
      state: 'West Bengal',
      lat: 22.5726,
      lng: 88.3639,
      overview: 'Eastern India’s cultural, educational, and emerging IT services hub with affordable living costs and historic transit.',
      transport: 'Kolkata Metro (Blue, Green, Purple & Orange lines), suburban rail, buses, ferries, yellow taxis.',
      edu: 'Jadavpur University, University of Calcutta, Presidency University, IIM Calcutta, St. Xavier’s.',
      hubs: 'Salt Lake Sector V, New Town Rajarhat IT Hub, Park Street & Dalhousie.',
      facilities: 'SSKM, Apollo Gleneagles, Medica Superspecialty, New Market & Gariahat.',
      localities: ['Salt Lake Sector V', 'New Town', 'Jadavpur', 'Ballygunge', 'Behala', 'Dum Dum', 'Tollygunge']
    },
    {
      name: 'Visakhapatnam',
      state: 'Andhra Pradesh',
      lat: 17.6868,
      lng: 83.2185,
      overview: 'Coastal port and growing IT/naval city in Andhra Pradesh offering calm residential pockets and sea-breeze neighbourhoods.',
      transport: 'APSRTC city buses, Visakhapatnam Junction rail, NAD Junction corridor, NH-16 BRTS.',
      edu: 'Andhra University, GITAM University, IIM Visakhapatnam, IIPE.',
      hubs: 'Rushikonda IT SEZ (Hill No. 2 & 3), Visakhapatnam Steel Plant, Naval Dockyard, Dwaraka Nagar.',
      facilities: 'King George Hospital, Care Hospitals, MVP Colony markets, RK Beach.',
      localities: ['MVP Colony', 'Madhurawada', 'Rushikonda', 'Seethammadhara', 'Gajuwaka', 'Dwaraka Nagar']
    },
    {
      name: 'Vijayawada',
      state: 'Andhra Pradesh',
      lat: 16.5062,
      lng: 80.648,
      overview: 'Major commercial, coaching, and railway junction city along the Krishna river serving coastal Andhra migrants and students.',
      transport: 'Vijayawada Junction (South Central Railway), Pandit Nehru Bus Station, APSRTC city routes.',
      edu: 'KL University, SRM AP (nearby Amaravati), Siddhartha Academy, Acharya Nagarjuna University.',
      hubs: 'Benz Circle commercial hub, Auto Nagar, Mangalagiri IT Park, Tadepalli.',
      facilities: 'AIIMS Mangalagiri, Ramesh Hospitals, Besant Road, MG Road.',
      localities: ['Benz Circle', 'Patamata', 'Moghalrajpuram', 'Gollapudi', 'Poranki', 'Mangalagiri']
    },
    {
      name: 'Kochi',
      state: 'Kerala',
      lat: 9.9312,
      lng: 76.2673,
      overview: 'Kerala’s commercial and maritime hub featuring clean metro-waterways connectivity and prominent IT campuses.',
      transport: 'Kochi Metro, Kochi Water Metro, KSRTC buses, Ernakulam Junction & Town rail.',
      edu: 'CUSAT (Cochin University), Maharajas College, Rajagiri School of Engineering.',
      hubs: 'Infopark Kakkanad, SmartCity Kochi, Cochin Shipyard, MG Road.',
      facilities: 'Amrita Hospital, Aster Medcity, Lakeshore Hospital, Lulu Mall Edappally.',
      localities: ['Kakkanad', 'Edappally', 'Kaloor', 'Aluva', 'Palarivattom', 'Vyttila']
    },
    {
      name: 'Ahmedabad',
      state: 'Gujarat',
      lat: 23.0225,
      lng: 72.5714,
      overview: 'Western commercial, textile, and higher-education city with dedicated BRTS bus corridors and expanding Sabarmati riverfront zones.',
      transport: 'Ahmedabad Metro, Janmarg BRTS, AMTS buses, Kalupur Railway Station.',
      edu: 'IIM Ahmedabad, NID, CEPT University, Gujarat University, Nirma University.',
      hubs: 'SG Highway corporate belt, GIFT City (Gandhinagar corridor), Prahlad Nagar, Sanand.',
      facilities: 'Civil Hospital, Apollo Bhat, Sterling Hospital, Law Garden & Manek Chowk.',
      localities: ['Navrangpura', 'Vastrapur', 'SG Highway', 'Satellite', 'Bopal', 'Gota']
    },
    {
      name: 'Jaipur',
      state: 'Rajasthan',
      lat: 26.9124,
      lng: 75.7873,
      overview: 'Rajasthan’s capital and fast-expanding IT, education, and tourism hub with affordable student neighbourhoods.',
      transport: 'Jaipur Metro, JCTSL low-floor buses, Jaipur Junction & Durgapura rail.',
      edu: 'MNIT Jaipur, University of Rajasthan, Manipal University Jaipur, JECRC.',
      hubs: 'Sitapura Industrial & IT Area, Mahindra World City, Malviya Nagar, Mansarovar.',
      facilities: 'SMS Hospital, Fortis Escorts, Bapu Bazaar & Raja Park.',
      localities: ['Malviya Nagar', 'Mansarovar', 'Vaishali Nagar', 'Jagatpura', 'Raja Park', 'Tonk Road']
    },
    {
      name: 'Coimbatore',
      state: 'Tamil Nadu',
      lat: 11.0168,
      lng: 76.9558,
      overview: 'Pleasant Western Ghats industrial and engineering-college city known for textile, precision manufacturing, and IT parks.',
      transport: 'TNSTC town buses, Coimbatore Junction rail, Avinashi Road express corridor.',
      edu: 'PSG College of Technology, Amrita Vishwa Vidyapeetham, Coimbatore Institute of Technology, TNAU.',
      hubs: 'TIDEL Park Coimbatore, CHIL SEZ Saravanampatti, Peelamedu, Kurichi.',
      facilities: 'PSG Hospitals, KMCH, Ganga Hospital, RS Puram & Gandhipuram.',
      localities: ['Peelamedu', 'Saravanampatti', 'RS Puram', 'Gandhipuram', 'Singanallur', 'Saibaba Colony']
    },
    {
      name: 'Gurugram',
      state: 'Haryana',
      lat: 28.4595,
      lng: 77.0266,
      overview: 'Major corporate and consulting hub in NCR connected directly to South Delhi via Yellow Line and Rapid Metro.',
      transport: 'Delhi Metro Yellow Line, Rapid Metro Gurugram, NH-48 expressway shuttles.',
      edu: 'MDI Gurugram, Ashoka/NorthCap University, GD Goenka.',
      hubs: 'DLF Cyber City, Udyog Vihar, Golf Course Road, Sohna Road IT Parks.',
      facilities: 'Medanta The Medicity, Artemis, Fortis Memorial, Galleria & Sector 29.',
      localities: ['DLF Phase 2', 'Sector 49', 'Sohna Road', 'Sector 56', 'Udyog Vihar', 'Palam Vihar']
    },
    {
      name: 'Noida',
      state: 'Uttar Pradesh',
      lat: 28.5355,
      lng: 77.391,
      overview: 'Planned NCR city offering wide green sectors, Aqua/Blue Metro access, and tech/media employment corridors.',
      transport: 'Delhi Metro Blue Line, Noida Metro Aqua Line, Noida-Greater Noida Expressway.',
      edu: 'Amity University, Jaypee Institute (JIIT), Shiv Nadar University, Gautam Buddha University.',
      hubs: 'Sector 62 IT Hub, Sector 125-127 Expressway belt, Film City Sector 16A, Sector 142.',
      facilities: 'Kailash Hospital, Max Noida, Fortis Sector 62, Atta Market & Sector 18.',
      localities: ['Sector 62', 'Sector 18', 'Sector 76', 'Sector 137', 'Sector 15', 'Greater Noida West']
    }
  ];

  const insertCity = db.prepare(`
    INSERT INTO cities (name, state, latitude, longitude, overview, transport_info, educational_institutions, employment_hubs, essential_facilities, popular_localities_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of citiesSeed) {
    insertCity.run(c.name, c.state, c.lat, c.lng, c.overview, c.transport, c.edu, c.hubs, c.facilities, JSON.stringify(c.localities));
  }

  // Seed key landmarks / IT parks / Colleges / Metro / Railway / Hospitals across India
  const locationsSeed = [
    ['Manyata Tech Park', 'Bengaluru', 'Karnataka', '560045', 'it_park', 13.0458, 77.6203],
    ['Silk Board Junction', 'Bengaluru', 'Karnataka', '560068', 'bus', 12.9177, 77.6238],
    ['Indiranagar Metro Station', 'Bengaluru', 'Karnataka', '560038', 'metro', 12.9784, 77.6408],
    ['Christ University Central Campus', 'Bengaluru', 'Karnataka', '560029', 'university', 12.9344, 77.6062],
    ['Electronic City Phase 1', 'Bengaluru', 'Karnataka', '560100', 'it_park', 12.8452, 77.6602],
    ['HITEC City Cyber Towers', 'Hyderabad', 'Telangana', '500081', 'it_park', 17.4504, 78.381],
    ['Ameerpet Metro Interchange', 'Hyderabad', 'Telangana', '500016', 'metro', 17.4375, 78.4483],
    ['IIIT Hyderabad', 'Hyderabad', 'Telangana', '500032', 'college', 17.4455, 78.3489],
    ['Secunderabad Railway Station', 'Hyderabad', 'Telangana', '500003', 'railway', 17.4344, 78.5016],
    ['Hinjewadi Phase 1 IT Park', 'Pune', 'Maharashtra', '411057', 'it_park', 18.5913, 73.7389],
    ['Savitribai Phule Pune University', 'Pune', 'Maharashtra', '411007', 'university', 18.5529, 73.8246],
    ['Pune Junction Railway Station', 'Pune', 'Maharashtra', '411001', 'railway', 18.5289, 73.8744],
    ['IIT Madras Main Gate', 'Chennai', 'Tamil Nadu', '600036', 'college', 12.9915, 80.2337],
    ['Tidel Park Taramani', 'Chennai', 'Tamil Nadu', '600113', 'it_park', 12.9895, 80.2491],
    ['Guindy Metro Station', 'Chennai', 'Tamil Nadu', '600032', 'metro', 13.0089, 80.213],
    ['IIT Bombay Powai', 'Mumbai', 'Maharashtra', '400076', 'college', 19.1334, 72.9133],
    ['Bandra Kurla Complex', 'Mumbai', 'Maharashtra', '400051', 'it_park', 19.0653, 72.868],
    ['Andheri Railway & Metro Hub', 'Mumbai', 'Maharashtra', '400058', 'railway', 19.1197, 72.8464],
    ['Delhi University North Campus', 'Delhi', 'Delhi', '110007', 'university', 28.6889, 77.2116],
    ['AIIMS New Delhi', 'Delhi', 'Delhi', '110029', 'hospital', 28.5672, 77.21],
    ['Salt Lake Sector V IT Hub', 'Kolkata', 'West Bengal', '700091', 'it_park', 22.5735, 88.4331],
    ['Jadavpur University', 'Kolkata', 'West Bengal', '700032', 'university', 22.4989, 88.3714],
    ['Infopark Kakkanad', 'Kochi', 'Kerala', '682042', 'it_park', 10.0106, 76.364],
    ['Rushikonda IT Park', 'Visakhapatnam', 'Andhra Pradesh', '530045', 'it_park', 17.7832, 83.3854],
    ['DLF Cyber City', 'Gurugram', 'Haryana', '122002', 'it_park', 28.495, 77.0895],
    ['Noida Sector 62 Electronic City', 'Noida', 'Uttar Pradesh', '201309', 'it_park', 28.6279, 77.3649],
    ['PSG College of Technology', 'Coimbatore', 'Tamil Nadu', '641004', 'college', 11.0247, 77.0028],
    ['IIM Ahmedabad', 'Ahmedabad', 'Gujarat', '380015', 'college', 23.0322, 72.5331],
    ['MNIT Jaipur', 'Jaipur', 'Rajasthan', '302017', 'college', 26.8639, 75.8108],
    ['Benz Circle Market & Transit', 'Vijayawada', 'Andhra Pradesh', '520010', 'market', 16.4997, 80.6561]
  ];
  const insertLoc = db.prepare(`
    INSERT INTO locations (name, city, state, pin_code, category, latitude, longitude)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const loc of locationsSeed) {
    insertLoc.run(...loc);
  }

  // Showcase non-loginable host records (no hardcoded login passwords; real users register or claim admin)
  const insertShowcaseUser = db.prepare(`
    INSERT INTO users (email, password_hash, full_name, role, phone, is_active)
    VALUES (?, 'SHOWCASE_RECORD_NO_LOGIN', ?, ?, ?, 1)
  `);
  const owner1Id = Number(insertShowcaseUser.run('host.blr@oorutocity.local', 'Raghavendra Rao', 'owner', '+91 98450 11223').lastInsertRowid);
  const owner2Id = Number(insertShowcaseUser.run('host.hyd@oorutocity.local', 'Lakshmi Narayana', 'owner', '+91 98490 33445').lastInsertRowid);
  const owner3Id = Number(insertShowcaseUser.run('host.pun@oorutocity.local', 'Sneha Kulkarni', 'owner', '+91 98220 55667').lastInsertRowid);
  const owner4Id = Number(insertShowcaseUser.run('host.chn@oorutocity.local', 'Karthikeyan S.', 'owner', '+91 98400 77889').lastInsertRowid);

  const seeker1Id = Number(insertShowcaseUser.run('mate.arjun@oorutocity.local', 'Arjun Verma', 'seeker', '+91 99000 10001').lastInsertRowid);
  const seeker2Id = Number(insertShowcaseUser.run('mate.priya@oorutocity.local', 'Priya Nair', 'seeker', '+91 99000 10002').lastInsertRowid);
  const seeker3Id = Number(insertShowcaseUser.run('mate.rohit@oorutocity.local', 'Rohit Deshmukh', 'seeker', '+91 99000 10003').lastInsertRowid);
  const seeker4Id = Number(insertShowcaseUser.run('mate.ananya@oorutocity.local', 'Ananya Reddy', 'seeker', '+91 99000 10004').lastInsertRowid);

  const insertProp = db.prepare(`
    INSERT INTO properties (
      owner_id, title, property_type, state, city, locality, pin_code, landmark,
      latitude, longitude, exact_address_private, share_exact_address,
      monthly_rent, security_deposit, maintenance_charges, electricity_estimate, water_charges, internet_estimate,
      available_from, bedrooms, bathrooms, furnishing_status, water_availability, electricity_details,
      parking, wifi, food_availability, gender_preference, tenant_preference, restrictions,
      description, owner_contact_name, owner_contact_phone, status, verification_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertImg = db.prepare('INSERT INTO property_images (property_id, url, caption, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
  const insertVer = db.prepare(`
    INSERT INTO property_verifications (
      property_id, status, identity_checked, ownership_checked, location_checked,
      rent_deposit_checked, media_checked, availability_checked, notes, reviewed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const propertiesSeed = [
    {
      ownerId: owner1Id,
      title: 'Sunlit Studio Near BTM 2nd Stage & Silk Board',
      type: 'Studio Apartment',
      state: 'Karnataka',
      city: 'Bengaluru',
      locality: 'BTM Layout',
      pin: '560076',
      landmark: 'Silk Board Junction (750m)',
      lat: 12.9166,
      lng: 77.6101,
      privateAddr: '14th Cross, 29th Main, BTM 2nd Stage, Bengaluru 560076',
      rent: 11500,
      deposit: 30000,
      maint: 800,
      elec: 900,
      water: 300,
      net: 650,
      avail: '2026-12-20',
      beds: 1,
      baths: 1,
      furnishing: 'Fully Furnished',
      waterAvail: '24x7 Cauvery + Borewell',
      elecDetails: 'Separate BESCOM sub-meter, inverter backup for lights & Wi-Fi',
      parking: 1,
      wifi: 1,
      food: 'Self-Cooking Kitchenette',
      gender: 'Any',
      tenant: 'Students & Working Professionals',
      restrictions: 'No loud music after 10:30 PM',
      desc: 'Designed for newcomers moving to Bengaluru for IT or university roles. Includes study desk, ergonomic chair, wardrobe, induction setup, and walking access to BMTC and ORR buses.',
      name: 'Raghavendra Rao',
      phone: '+91 98450 11223',
      verStatus: 'verified',
      img: '/src/assets/images/prop_bengaluru_studio_1797339483217.jpg',
      checks: [1, 1, 1, 1, 1, 1, 'Owner Aadhaar, BESCOM bill, locality coordinates, and recent walkthrough verified.']
    },
    {
      ownerId: owner2Id,
      title: 'Spacious 2BHK Family Flat Near Madhapur Metro',
      type: 'Apartment',
      state: 'Telangana',
      city: 'Hyderabad',
      locality: 'Madhapur',
      pin: '500081',
      landmark: 'HITEC City Cyber Towers (1.4 km)',
      lat: 17.4483,
      lng: 78.3915,
      privateAddr: 'Plot 42, Kavuri Hills Phase 1, Madhapur, Hyderabad 500081',
      rent: 22000,
      deposit: 44000,
      maint: 1800,
      elec: 1500,
      water: 400,
      net: 799,
      avail: '2026-12-18',
      beds: 2,
      baths: 2,
      furnishing: 'Semi-Furnished',
      waterAvail: 'Manjeera Municipal + Borewell',
      elecDetails: 'TSSPDCL meter with DG power backup for lifts and common areas',
      parking: 1,
      wifi: 0,
      food: 'Full Modular Kitchen',
      gender: 'Any',
      tenant: 'Families & Working Professionals',
      restrictions: '2-month deposit standard, no subletting without owner consent',
      desc: 'Well-ventilated 2BHK apartment ideal for families relocating to Hyderabad or two working professionals sharing. Close to Rythu Bazaar, clinics, and Blue Line Metro.',
      name: 'Lakshmi Narayana',
      phone: '+91 98490 33445',
      verStatus: 'verified',
      img: '/src/assets/images/prop_hyderabad_2bhk_1797339483851.jpg',
      checks: [1, 1, 1, 1, 1, 1, 'Property tax receipt, owner identity, and Madhapur location pin verified.']
    },
    {
      ownerId: owner3Id,
      title: 'Twin-Sharing Student PG Near Shivajinagar & SPPU',
      type: 'PG Accommodation',
      state: 'Maharashtra',
      city: 'Pune',
      locality: 'Shivajinagar',
      pin: '411005',
      landmark: 'Savitribai Phule Pune University (2.1 km)',
      lat: 18.5308,
      lng: 73.8475,
      privateAddr: 'Lane 3, Model Colony, Shivajinagar, Pune 411005',
      rent: 7800,
      deposit: 10000,
      maint: 0,
      elec: 400,
      water: 0,
      net: 0,
      avail: '2026-12-16',
      beds: 1,
      baths: 1,
      furnishing: 'Fully Furnished',
      waterAvail: '24x7 PMC Municipal Water + RO Drinking',
      elecDetails: 'Included up to 80 units per room',
      parking: 1,
      wifi: 1,
      food: 'Home-style Veg Breakfast & Dinner Included',
      gender: 'Women Only',
      tenant: 'Students & Early-Career Trainees',
      restrictions: 'Visitors allowed in common lounge until 8:30 PM',
      desc: 'Safe, quiet twin-sharing PG tailored for college students moving from smaller towns in Maharashtra and across India. Dedicated study tables, bookshelves, high-speed fibre Wi-Fi, and laundry space.',
      name: 'Sneha Kulkarni',
      phone: '+91 98220 55667',
      verStatus: 'location_reviewed',
      img: '/src/assets/images/prop_pune_pg_room_1797339482304.jpg',
      checks: [1, 1, 1, 1, 0, 0, 'Identity and Model Colony coordinates reviewed; media & availability check pending final sign-off.']
    },
    {
      ownerId: owner4Id,
      title: 'Quiet Ground-Floor Independent Portion in Adyar',
      type: 'Independent House',
      state: 'Tamil Nadu',
      city: 'Chennai',
      locality: 'Adyar',
      pin: '600020',
      landmark: 'IIT Madras Main Gate (1.8 km)',
      lat: 13.0012,
      lng: 80.2565,
      privateAddr: '19, 2nd Cross Street, Kasturba Nagar, Adyar, Chennai 600020',
      rent: 15500,
      deposit: 45000,
      maint: 500,
      elec: 1100,
      water: 250,
      net: 699,
      avail: '2027-01-01',
      beds: 1,
      baths: 1,
      furnishing: 'Semi-Furnished',
      waterAvail: 'Metro Water + Borewell',
      elecDetails: 'TANGEDCO direct domestic tariff meter',
      parking: 1,
      wifi: 0,
      food: 'Separate Kitchen Room',
      gender: 'Any',
      tenant: 'Families & PhD/Masters Scholars',
      restrictions: 'Quiet residential lane, pets negotiable',
      desc: 'Shaded veranda portion of a family-owned independent house in Kasturba Nagar. Walkable to MRTS station, bus terminus, organic markets, and Taramani IT corridor.',
      name: 'Karthikeyan S.',
      phone: '+91 98400 77889',
      verStatus: 'verified',
      img: '/src/assets/images/prop_chennai_independent_1797339482632.jpg',
      checks: [1, 1, 1, 1, 1, 1, 'Owner residence verified on-site; clear rent & deposit agreement confirmed.']
    },
    {
      ownerId: owner1Id,
      title: 'Budget Single Room Near Manyata Tech Park',
      type: 'Single Room',
      state: 'Karnataka',
      city: 'Bengaluru',
      locality: 'Nagawara',
      pin: '560045',
      landmark: 'Manyata Tech Park Gate 2 (900m)',
      lat: 13.0422,
      lng: 77.6145,
      privateAddr: '5th Main, Veerannapalya, Nagawara, Bengaluru 560045',
      rent: 8200,
      deposit: 20000,
      maint: 400,
      elec: 600,
      water: 200,
      net: 500,
      avail: '2026-12-22',
      beds: 1,
      baths: 1,
      furnishing: 'Semi-Furnished',
      waterAvail: '24x7 Borewell + Solar Hot Water',
      elecDetails: 'Separate meter',
      parking: 1,
      wifi: 1,
      food: 'Tiffin & Mess Available Nearby',
      gender: 'Any',
      tenant: 'Working Professionals & Interns',
      restrictions: '1-month notice period',
      desc: 'Clean private room with attached bathroom and balcony access, ideal for newcomers starting roles at Manyata Tech Park who want zero broker fee.',
      name: 'Raghavendra Rao',
      phone: '+91 98450 11223',
      verStatus: 'availability_confirmed',
      img: '/src/assets/images/hero_indian_city_home_1797339483352.jpg',
      checks: [1, 1, 1, 1, 1, 1, 'Owner confirmed availability for Dec 22 move-in.']
    },
    {
      ownerId: owner3Id,
      title: 'Shared 2-Bed Room for Students Near DU North Campus',
      type: 'Shared Room',
      state: 'Delhi',
      city: 'Delhi',
      locality: 'Kamla Nagar',
      pin: '110007',
      landmark: 'DU North Campus Vishwavidyalaya Metro (1.1 km)',
      lat: 28.6808,
      lng: 77.2044,
      privateAddr: 'Block D, Bungalow Road Lane, Kamla Nagar, Delhi 110007',
      rent: 6800,
      deposit: 6800,
      maint: 300,
      elec: 700,
      water: 0,
      net: 400,
      avail: '2026-12-17',
      beds: 1,
      baths: 1,
      furnishing: 'Fully Furnished',
      waterAvail: 'DJB Water + RO Purifier',
      elecDetails: 'BSES meter split equally between roommates',
      parking: 0,
      wifi: 1,
      food: 'Optional Tiffin Service (Rs 3,200/mo)',
      gender: 'Men Only',
      tenant: 'Students & UPSC Aspirants',
      restrictions: 'No smoking indoors',
      desc: 'Affordable student-friendly shared accommodation steps away from Vishwavidyalaya Metro and library centres.',
      name: 'Sneha Kulkarni',
      phone: '+91 98220 55667',
      verStatus: 'documents_under_review',
      img: '/src/assets/images/prop_pune_pg_room_1797339482304.jpg',
      checks: [1, 0, 1, 0, 0, 0, 'Identity submitted; rental authorization under admin review.']
    },
    {
      ownerId: owner2Id,
      title: 'Compact 1RK Near Infopark Kakkanad Express',
      type: 'Studio Apartment',
      state: 'Kerala',
      city: 'Kochi',
      locality: 'Kakkanad',
      pin: '682030',
      landmark: 'Infopark Phase 1 Gate (1.5 km)',
      lat: 10.0159,
      lng: 76.3419,
      privateAddr: 'Edachira Road, Kakkanad, Kochi 682030',
      rent: 9500,
      deposit: 20000,
      maint: 500,
      elec: 750,
      water: 150,
      net: 599,
      avail: '2026-12-25',
      beds: 1,
      baths: 1,
      furnishing: 'Fully Furnished',
      waterAvail: '24x7 KWA + Well Water',
      elecDetails: 'KSEB meter',
      parking: 1,
      wifi: 1,
      food: 'Kitchenette + Homely Mess Opposite',
      gender: 'Any',
      tenant: 'Working Professionals',
      restrictions: 'Minimum 6-month stay',
      desc: 'Bright studio with balcony greenery, covered two-wheeler parking, and fast fibre broadband for hybrid tech roles in Kakkanad.',
      name: 'Lakshmi Narayana',
      phone: '+91 98490 33445',
      verStatus: 'verified',
      img: '/src/assets/images/prop_bengaluru_studio_1797339483217.jpg',
      checks: [1, 1, 1, 1, 1, 1, 'All documents, locality, and photos verified.']
    },
    {
      ownerId: owner4Id,
      title: '1BHK Family & Working Unit Near Rushikonda IT Hill',
      type: 'Family Accommodation',
      state: 'Andhra Pradesh',
      city: 'Visakhapatnam',
      locality: 'Madhurawada',
      pin: '530048',
      landmark: 'Rushikonda IT SEZ (2.4 km)',
      lat: 17.7918,
      lng: 83.3534,
      privateAddr: 'Mithilapuri VUDA Colony, Madhurawada, Visakhapatnam 530048',
      rent: 10500,
      deposit: 21000,
      maint: 600,
      elec: 850,
      water: 200,
      net: 550,
      avail: '2026-12-20',
      beds: 1,
      baths: 1,
      furnishing: 'Semi-Furnished',
      waterAvail: 'GVMC Water + Borewell',
      elecDetails: 'APEPDCL individual meter',
      parking: 1,
      wifi: 0,
      food: 'Separate Kitchen',
      gender: 'Any',
      tenant: 'Families & Working Professionals',
      restrictions: 'Family-friendly quiet street',
      desc: 'Breezy 1BHK near Rushikonda beach corridor and IT hills, with ceiling fans, wardrobes, and easy NH-16 bus access.',
      name: 'Karthikeyan S.',
      phone: '+91 98400 77889',
      verStatus: 'verified',
      img: '/src/assets/images/prop_chennai_independent_1797339482632.jpg',
      checks: [1, 1, 1, 1, 1, 1, 'Verified family landlord and property papers.']
    },
    {
      ownerId: owner1Id,
      title: '2BHK Balcony Flat Near Noida Sector 62 Metro',
      type: 'Apartment',
      state: 'Uttar Pradesh',
      city: 'Noida',
      locality: 'Sector 62',
      pin: '201309',
      landmark: 'Noida Electronic City Metro (800m)',
      lat: 28.6254,
      lng: 77.3672,
      privateAddr: 'Block C, Sector 62, Noida 201309',
      rent: 18500,
      deposit: 37000,
      maint: 1500,
      elec: 1400,
      water: 300,
      net: 700,
      avail: '2026-12-19',
      beds: 2,
      baths: 2,
      furnishing: 'Semi-Furnished',
      waterAvail: '24x7 Noida Authority Supply',
      elecDetails: 'Prepaid society meter with 3kVA backup',
      parking: 1,
      wifi: 1,
      food: 'Modular Kitchen',
      gender: 'Any',
      tenant: 'Families & Tech Employees',
      restrictions: 'Society gate pass required for shifting',
      desc: 'Walkable to Blue Line Metro and Sector 62 IT campuses. Ideal for families or two roommates splitting rent.',
      name: 'Raghavendra Rao',
      phone: '+91 98450 11223',
      verStatus: 'verified',
      img: '/src/assets/images/prop_hyderabad_2bhk_1797339483851.jpg',
      checks: [1, 1, 1, 1, 1, 1, 'Flat registry & society NOC reviewed.']
    },
    {
      ownerId: owner3Id,
      title: 'Affordable Hostel Bed Near Salt Lake Sector V',
      type: 'Hostel',
      state: 'West Bengal',
      city: 'Kolkata',
      locality: 'Salt Lake Sector V',
      pin: '700091',
      landmark: 'Sector V Metro Station (600m)',
      lat: 22.5741,
      lng: 88.4312,
      privateAddr: 'AQ Block, Salt Lake Sector V, Kolkata 700091',
      rent: 6200,
      deposit: 6200,
      maint: 0,
      elec: 350,
      water: 0,
      net: 0,
      avail: '2026-12-16',
      beds: 1,
      baths: 1,
      furnishing: 'Fully Furnished',
      waterAvail: '24x7 Bidhannagar Municipal + Purifier',
      elecDetails: 'Included up to standard fan/light/laptop load',
      parking: 0,
      wifi: 1,
      food: '3 Meals Bengali & North Indian Mess Included',
      gender: 'Any',
      tenant: 'Students & IT Trainees',
      restrictions: 'Biometric gate entry after 11 PM',
      desc: 'Clean, zero-brokerage hostel accommodation right inside Sector V for trainees and university interns moving to Kolkata.',
      name: 'Sneha Kulkarni',
      phone: '+91 98220 55667',
      verStatus: 'identity_submitted',
      img: '/src/assets/images/city_skyline_india_1797339484545.jpg',
      checks: [1, 0, 0, 0, 0, 0, 'Owner identity submitted; site verification scheduled.']
    }
  ];

  for (const p of propertiesSeed) {
    const res = insertProp.run(
      p.ownerId, p.title, p.type, p.state, p.city, p.locality, p.pin, p.landmark,
      p.lat, p.lng, p.privateAddr, 0,
      p.rent, p.deposit, p.maint, p.elec, p.water, p.net,
      p.avail, p.beds, p.baths, p.furnishing, p.waterAvail, p.elecDetails,
      p.parking, p.wifi, p.food, p.gender, p.tenant, p.restrictions,
      p.desc, p.name, p.phone, 'available', p.verStatus
    );
    const propId = Number(res.lastInsertRowid);
    insertImg.run(propId, p.img, p.title, 1, 0);
    insertVer.run(propId, p.verStatus, p.checks[0], p.checks[1], p.checks[2], p.checks[3], p.checks[4], p.checks[5], p.checks[6], p.verStatus === 'verified' ? new Date().toISOString() : null);
  }

  // Seed Roommate Profiles (privacy-safe: no phone or email exposed)
  const insertRoommate = db.prepare(`
    INSERT INTO roommate_profiles (
      user_id, display_name, age_range, occupation_status, preferred_city, preferred_locality,
      budget_min, budget_max, move_in_date, room_sharing_pref, food_preference,
      lifestyle_prefs_json, accommodation_type, bio
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertRoommate.run(
    seeker1Id, 'Arjun V.', '22-25', 'Software Engineer (Fresher)', 'Bengaluru', 'BTM Layout / HSR',
    7000, 12000, '2026-12-22', 'Twin Sharing or Private Room in 2BHK', 'Vegetarian',
    JSON.stringify(['Early Riser', 'Non-Smoker', 'Quiet Study Hours', 'Home-cooked Meals']),
    'Apartment', 'Moving from Davanagere for my first software role near Silk Board. Looking for a tidy, respectful flatmate to split a 2BHK.'
  );
  insertRoommate.run(
    seeker2Id, 'Priya N.', '21-24', 'Postgraduate Student', 'Pune', 'Shivajinagar / Kothrud',
    5500, 9000, '2026-12-20', 'Twin Sharing', 'Eggetarian',
    JSON.stringify(['Non-Smoker', 'Studious', 'Clean Common Areas', 'Metro Commute']),
    'PG Accommodation', 'Relocating from Kochi for my Masters at SPPU. Prefer a calm shared room near bus/metro.'
  );
  insertRoommate.run(
    seeker3Id, 'Rohit D.', '24-28', 'Data Analyst', 'Hyderabad', 'Madhapur / Kondapur',
    8500, 14000, '2027-01-01', 'Private Room in 2BHK/3BHK', 'Flexible (Veg/Non-Veg)',
    JSON.stringify(['Work from Office', 'Gym Goer', 'Non-Smoker', 'Shared Cook']),
    'Apartment', 'Moving from Nashik to HITEC City. Happy to team up with 1-2 working professionals to rent a verified 2BHK.'
  );
  insertRoommate.run(
    seeker4Id, 'Ananya R.', '22-26', 'UX Designer', 'Chennai', 'Adyar / Velachery',
    7500, 12500, '2026-12-28', 'Private Room in 2BHK', 'Vegetarian',
    JSON.stringify(['Quiet Evenings', 'Clean Kitchen', 'Plant Lover', 'Non-Smoker']),
    'Independent House', 'Shifting from Vijayawada to Taramani. Looking for a friendly flatmate who appreciates clean shared spaces.'
  );

  // Seed Local Services Marketplace
  const insertProvider = db.prepare(`
    INSERT INTO service_providers (business_name, category, city, locality, contact_phone, contact_email, is_verified, is_sponsored, rating)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertService = db.prepare(`
    INSERT INTO service_listings (provider_id, title, description, price_range, service_areas, is_sponsored)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const sp1 = Number(insertProvider.run('NammaShift Packers & Movers', 'packers_movers', 'Bengaluru', 'BTM, HSR, Electronic City', '+91 80 4112 8899', 'bookings@nammashift.in', 1, 1, 4.7).lastInsertRowid);
  insertService.run(sp1, 'Inter-city Luggage & 1BHK Relocation', 'Door-to-door packing with waterproof cartons for students and families moving into Bengaluru.', 'Rs 3,500 - Rs 9,500', 'BTM Layout, HSR, Whitefield, Electronic City', 1);

  const sp2 = Number(insertProvider.run('MetroFibre Broadband Hub', 'internet', 'Bengaluru', 'All Bengaluru Zones', '+91 80 4990 2211', 'support@metrofibre.in', 1, 0, 4.6).lastInsertRowid);
  insertService.run(sp2, '24-Hour Home Fibre Installation (Zero Deposit Router)', '100 Mbps and 200 Mbps monthly plans with same-day installation for new tenants.', 'Rs 599 - Rs 899 / month', 'BTM, Koramangala, Indiranagar, Nagawara', 0);

  const sp3 = Number(insertProvider.run('DeccanHome Furniture Rentals', 'furniture_rental', 'Hyderabad', 'Madhapur, Gachibowli, Kondapur', '+91 40 2311 7744', 'hello@deccanhome.in', 1, 1, 4.5).lastInsertRowid);
  insertService.run(sp3, 'Work-from-Home & Bed Essentials Combo', 'Rent a solid-wood study desk, chair, cot, and mattress with free delivery and pickup.', 'Rs 899 - Rs 1,650 / month', 'Madhapur, Gachibowli, Kondapur, Miyapur', 1);

  const sp4 = Number(insertProvider.run('Sahyadri Clean & Laundry Co.', 'laundry', 'Pune', 'Shivajinagar, Kothrud, Baner', '+91 20 2566 3300', 'care@sahyadriclean.in', 1, 0, 4.8).lastInsertRowid);
  insertService.run(sp4, 'Student Monthly Wash & Iron Pickup', 'Twice-weekly hostel and PG laundry pickup with 24-hour doorstep return.', 'Rs 650 / month (12 kg)', 'Shivajinagar, Model Colony, Kothrud, Hinjewadi', 0);

  const sp5 = Number(insertProvider.run('Marina Deep Cleaning & Pest Care', 'cleaning', 'Chennai', 'Adyar, Velachery, OMR', '+91 44 2441 9900', 'team@marinaclean.in', 1, 0, 4.6).lastInsertRowid);
  insertService.run(sp5, 'Move-In Ready Kitchen & Bathroom Sanitization', 'Pre-move-in deep clean for 1BHK/2BHK rentals before unpacking.', 'Rs 1,499 - Rs 2,899', 'Adyar, Velachery, Guindy, Thoraipakkam', 0);

  const sp6 = Number(insertProvider.run('CityLink Local Commute Passes', 'local_transport', 'Delhi', 'North Campus, Laxmi Nagar, Saket', '+91 11 4008 5522', 'info@citylinkpass.in', 1, 0, 4.4).lastInsertRowid);
  insertService.run(sp6, 'Last-Mile E-Rickshaw & Metro Feeder Guidance', 'Verified monthly shuttle passes between university hostels and Metro stations.', 'Rs 700 - Rs 1,200 / month', 'Kamla Nagar, Mukherjee Nagar, Malviya Nagar', 0);
}
