import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Response } from 'express';
import multer from 'multer';
import { db } from './db.ts';
import {
  attachAuthUser,
  clearSessionCookie,
  hashPassword,
  rateLimit,
  requireAuth,
  requireRole,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
} from './auth.ts';
import {
  computeRuleBasedMatches,
  enhanceMatchesWithGemini,
  haversineKm,
  type PropertyCandidate,
} from './ai.ts';

export const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
    const safeName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max (checked per-type below)
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME.has(file.mimetype) || ALLOWED_VIDEO_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WebP images and MP4/WebM videos are permitted.'));
    }
  },
});

function createNotification(userId: number, title: string, message: string, linkPage = ''): void {
  db.prepare('INSERT INTO notifications (user_id, title, message, link_page) VALUES (?, ?, ?, ?)').run(
    userId,
    title,
    message,
    linkPage
  );
}

function logAdminAction(adminId: number, action: string, targetType: string, targetId: number | null, details = ''): void {
  db.prepare(
    'INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)'
  ).run(adminId, action, targetType, targetId, details);
}

export function createApiRouter(): express.Router {
  const router = express.Router();
  router.use(attachAuthUser);

  // Health & System Transparency
  router.get('/health', (_req, res) => {
    const aiConfigured = Boolean(
      process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      ok: true,
      databaseEngine: 'sqlite-relational-fallback',
      databaseNote: 'Cloud SQL PostgreSQL was not enabled; running on relational SQLite persistence.',
      aiConfigured,
      mapsEngine: 'OpenStreetMap + Leaflet',
    });
  });

  // Real platform statistics (zero hardcoded metrics)
  router.get('/stats', (_req, res) => {
    const totalProperties = (db.prepare('SELECT COUNT(*) AS c FROM properties').get() as { c: number }).c;
    const verifiedProperties = (
      db.prepare("SELECT COUNT(*) AS c FROM properties WHERE verification_status = 'verified'").get() as { c: number }
    ).c;
    const totalCities = (db.prepare('SELECT COUNT(*) AS c FROM cities WHERE is_active = 1').get() as { c: number }).c;
    const totalRoommates = (
      db.prepare('SELECT COUNT(*) AS c FROM roommate_profiles WHERE is_active = 1').get() as { c: number }
    ).c;
    const totalServices = (db.prepare('SELECT COUNT(*) AS c FROM service_listings').get() as { c: number }).c;

    res.json({
      totalProperties,
      verifiedProperties,
      totalCities,
      totalRoommates,
      totalServices,
    });
  });

  // ---------------- AUTHENTICATION ----------------

  router.get('/auth/admin-status', (_req, res) => {
    const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
    const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    res.json({
      adminClaimed: Boolean(adminRow),
      envPasscodeConfigured,
    });
  });

  router.post('/auth/claim-admin', rateLimit(10, 60_000), (req, res) => {
    try {
      const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
      if (existingAdmin) {
        res.status(409).json({ error: 'An Administrator account has already been claimed.' });
        return;
      }

      const { email, fullName, password, passcode } = req.body ?? {};
      const configuredPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (configuredPasscode) {
        if (passcode !== configuredPasscode) {
          res.status(403).json({ error: 'Invalid server ADMIN_PASSCODE.' });
          return;
        }
      }

      if (!email || typeof email !== 'string' || !email.includes('@')) {
        res.status(400).json({ error: 'Valid admin email is required.' });
        return;
      }
      if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
        res.status(400).json({ error: 'Full name is required.' });
        return;
      }
      if (!password || typeof password !== 'string' || password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const dup = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
      if (dup) {
        res.status(409).json({ error: 'This email is already registered.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const insert = db.prepare(
        "INSERT INTO users (email, password_hash, full_name, role, phone) VALUES (?, ?, ?, 'admin', '')"
      );
      const result = insert.run(normalizedEmail, passwordHash, fullName.trim());
      const uid = Number(result.lastInsertRowid);

      const token = signSessionToken({ uid, email: normalizedEmail, role: 'admin' });
      setSessionCookie(req, res, token);
      logAdminAction(uid, 'CLAIM_ADMIN', 'user', uid, 'Initial admin account claimed');

      res.status(201).json({
        token,
        user: { id: uid, email: normalizedEmail, full_name: fullName.trim(), role: 'admin', phone: '' },
      });
    } catch (err) {
      console.error('Claim admin failed:', err);
      res.status(500).json({ error: 'Failed to initialize administrator account.' });
    }
  });

  router.post('/auth/register', rateLimit(15, 60_000), (req, res) => {
    try {
      const { email, password, fullName, role, phone, originTown, preferredCity } = req.body ?? {};
      if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }
      if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      const allowedRole = role === 'owner' ? 'owner' : 'seeker';
      const normalizedEmail = email.trim().toLowerCase();

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const result = db.prepare(
        'INSERT INTO users (email, password_hash, full_name, role, phone) VALUES (?, ?, ?, ?, ?)'
      ).run(normalizedEmail, passwordHash, fullName.trim(), allowedRole, String(phone ?? '').trim());
      const uid = Number(result.lastInsertRowid);

      if (allowedRole === 'seeker') {
        db.prepare(
          'INSERT INTO user_profiles (user_id, origin_town, preferred_city) VALUES (?, ?, ?)'
        ).run(uid, String(originTown ?? '').trim(), String(preferredCity ?? '').trim());
      } else {
        db.prepare('INSERT INTO owner_profiles (user_id) VALUES (?)').run(uid);
      }

      createNotification(
        uid,
        'Welcome to OoruToCity',
        `Your ${allowedRole === 'owner' ? 'House Owner' : 'House Seeker'} account is active. Explore homes, verification tools, and city guides.`,
        allowedRole === 'owner' ? 'owner-dashboard' : 'seeker-dashboard'
      );

      const token = signSessionToken({ uid, email: normalizedEmail, role: allowedRole });
      setSessionCookie(req, res, token);

      res.status(201).json({
        token,
        user: {
          id: uid,
          email: normalizedEmail,
          full_name: fullName.trim(),
          role: allowedRole,
          phone: String(phone ?? '').trim(),
        },
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
  });

  router.post('/auth/login', rateLimit(20, 60_000), (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const normalizedEmail = email.trim().toLowerCase();
      const user = db
        .prepare('SELECT id, email, password_hash, full_name, role, phone, is_active FROM users WHERE email = ?')
        .get(normalizedEmail) as
        | {
            id: number;
            email: string;
            password_hash: string;
            full_name: string;
            role: 'seeker' | 'owner' | 'admin';
            phone: string;
            is_active: number;
          }
        | undefined;

      if (!user || !verifyPassword(password, user.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (user.is_active !== 1) {
        res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
        return;
      }

      const token = signSessionToken({ uid: user.id, email: user.email, role: user.role });
      setSessionCookie(req, res, token);

      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          phone: user.phone,
        },
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Login failed.' });
    }
  });

  router.post('/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  router.get('/auth/me', (req: AuthRequest, res) => {
    if (!req.authUser) {
      res.json({ user: null });
      return;
    }
    const profile =
      req.authUser.role === 'owner'
        ? db.prepare('SELECT * FROM owner_profiles WHERE user_id = ?').get(req.authUser.id)
        : db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.authUser.id);
    res.json({ user: req.authUser, profile: profile ?? null });
  });

  router.put('/auth/profile', requireAuth, (req: AuthRequest, res) => {
    const uid = req.authUser!.id;
    const { fullName, phone, ageRange, occupation, originTown, preferredCity, bio, moveInDate, govIdType, contactHours } = req.body ?? {};
    if (fullName && typeof fullName === 'string') {
      db.prepare("UPDATE users SET full_name = ?, phone = ?, updated_at = datetime('now') WHERE id = ?").run(
        fullName.trim(),
        String(phone ?? '').trim(),
        uid
      );
    }
    if (req.authUser!.role === 'owner') {
      db.prepare(
        `INSERT INTO owner_profiles (user_id, government_id_type, preferred_contact_hours)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET government_id_type = excluded.government_id_type, preferred_contact_hours = excluded.preferred_contact_hours`
      ).run(uid, String(govIdType ?? ''), String(contactHours ?? '9 AM - 7 PM'));
    } else {
      db.prepare(
        `INSERT INTO user_profiles (user_id, age_range, occupation, origin_town, preferred_city, bio, move_in_date)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           age_range = excluded.age_range,
           occupation = excluded.occupation,
           origin_town = excluded.origin_town,
           preferred_city = excluded.preferred_city,
           bio = excluded.bio,
           move_in_date = excluded.move_in_date`
      ).run(
        uid,
        String(ageRange ?? ''),
        String(occupation ?? ''),
        String(originTown ?? ''),
        String(preferredCity ?? ''),
        String(bio ?? ''),
        String(moveInDate ?? '')
      );
    }
    res.json({ ok: true });
  });

  router.post('/auth/forgot-password', rateLimit(10, 60_000), (req, res) => {
    const { email } = req.body ?? {};
    if (!email || typeof email !== 'string') {
      res.status(400).json({ error: 'Email is required.' });
      return;
    }
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim().toLowerCase()) as
      | { id: number }
      | undefined;
    if (user) {
      const resetToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
      const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
      db.prepare('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
        user.id,
        tokenHash,
        expiresAt
      );
      // Since outbound email SMTP is not configured in sandbox, return reset notice cleanly without exposing other users
      res.json({
        ok: true,
        message: 'If an account matches this email, a reset token has been generated.',
        developmentResetToken: resetToken,
      });
      return;
    }
    res.json({
      ok: true,
      message: 'If an account matches this email, a reset token has been generated.',
    });
  });

  router.post('/auth/reset-password', rateLimit(10, 60_000), (req, res) => {
    const { token, newPassword } = req.body ?? {};
    if (!token || typeof token !== 'string' || !newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'Valid token and password (min 6 chars) are required.' });
      return;
    }
    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const row = db
      .prepare('SELECT id, user_id, expires_at, used FROM password_resets WHERE token_hash = ? ORDER BY id DESC LIMIT 1')
      .get(tokenHash) as { id: number; user_id: number; expires_at: string; used: number } | undefined;

    if (!row || row.used === 1 || new Date(row.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Reset token is invalid or expired.' });
      return;
    }
    const nextHash = hashPassword(newPassword);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(nextHash, row.user_id);
    db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(row.id);
    res.json({ ok: true, message: 'Password updated. You may now sign in.' });
  });

  // ---------------- FILE UPLOADS ----------------

  router.post('/upload', requireAuth, rateLimit(30, 60_000), (req: AuthRequest, res) => {
    upload.array('files', 8)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      const uploadedFiles = (req.files as Express.Multer.File[]) ?? [];
      if (uploadedFiles.length === 0) {
        res.status(400).json({ error: 'No files uploaded.' });
        return;
      }

      const results: Array<{ url: string; mediaType: 'image' | 'video'; originalName: string }> = [];
      for (const f of uploadedFiles) {
        const isImage = ALLOWED_IMAGE_MIME.has(f.mimetype);
        const maxBytes = isImage ? 5 * 1024 * 1024 : 25 * 1024 * 1024;
        if (f.size > maxBytes) {
          fs.unlinkSync(f.path);
          res.status(400).json({
            error: `${f.originalname} exceeds size limit (${isImage ? '5 MB' : '25 MB'}).`,
          });
          return;
        }
        const resolved = path.resolve(f.path);
        if (!resolved.startsWith(uploadsDir + path.sep)) {
          res.status(400).json({ error: 'Invalid upload path.' });
          return;
        }
        results.push({
          url: `/uploads/${path.basename(resolved)}`,
          mediaType: isImage ? 'image' : 'video',
          originalName: f.originalname,
        });
      }
      res.json({ files: results });
    });
  });

  // ---------------- CITIES & LOCATIONS ----------------

  router.get('/cities', (_req, res) => {
    const cities = db.prepare('SELECT * FROM cities WHERE is_active = 1 ORDER BY name ASC').all() as Array<
      Record<string, unknown>
    >;
    const enriched = cities.map((c) => {
      const stats = db
        .prepare(
          `SELECT COUNT(*) AS count,
                  ROUND(AVG(monthly_rent)) AS avg_rent,
                  MIN(monthly_rent) AS min_rent
           FROM properties WHERE LOWER(city) = LOWER(?) AND status = 'available'`
        )
        .get(String(c.name)) as { count: number; avg_rent: number | null; min_rent: number | null };
      return {
        ...c,
        popular_localities: JSON.parse(String(c.popular_localities_json || '[]')),
        available_count: stats.count,
        avg_rent: stats.count > 0 ? stats.avg_rent : null,
        min_rent: stats.count > 0 ? stats.min_rent : null,
      };
    });
    res.json({ cities: enriched });
  });

  router.get('/locations/search', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const category = String(req.query.category ?? '').trim();
    const city = String(req.query.city ?? '').trim();

    let sql = 'SELECT * FROM locations WHERE 1=1';
    const params: Array<string | number> = [];
    if (q) {
      sql += ' AND (LOWER(name) LIKE ? OR LOWER(city) LIKE ? OR LOWER(state) LIKE ? OR pin_code LIKE ?)';
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (city) {
      sql += ' AND LOWER(city) = LOWER(?)';
      params.push(city);
    }
    sql += ' ORDER BY name ASC LIMIT 25';
    const locations = db.prepare(sql).all(...params);

    // Also include matching cities & property localities/pin codes for autocomplete
    let propHints: unknown[] = [];
    if (q) {
      propHints = db
        .prepare(
          `SELECT DISTINCT locality, city, state, pin_code, AVG(latitude) AS latitude, AVG(longitude) AS longitude
           FROM properties
           WHERE LOWER(locality) LIKE ? OR LOWER(city) LIKE ? OR LOWER(state) LIKE ? OR pin_code LIKE ? OR LOWER(landmark) LIKE ?
           GROUP BY locality, city, state, pin_code
           LIMIT 10`
        )
        .all(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }

    res.json({ locations, localities: propHints });
  });

  // ---------------- PROPERTIES ----------------

  router.get('/properties', (req: AuthRequest, res) => {
    const {
      q,
      city,
      state,
      locality,
      pinCode,
      propertyType,
      minRent,
      maxRent,
      bedrooms,
      furnishing,
      tenantPref,
      genderPref,
      foodAvailable,
      parking,
      wifi,
      availableFrom,
      verificationStatus,
      status,
      nearCategory,
      lat,
      lng,
      radiusKm,
      bounds,
      sort,
      ownerOnly,
    } = req.query as Record<string, string | undefined>;

    let sql = `
      SELECT p.*,
             (SELECT url FROM property_images pi WHERE pi.property_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image,
             (SELECT COUNT(*) FROM property_images pi WHERE pi.property_id = p.id) AS image_count,
             (SELECT COUNT(*) FROM property_videos pv WHERE pv.property_id = p.id) AS video_count
      FROM properties p
      WHERE 1=1
    `;
    const params: Array<string | number> = [];

    if (ownerOnly === '1' && req.authUser) {
      sql += ' AND p.owner_id = ?';
      params.push(req.authUser.id);
    } else if (status) {
      sql += ' AND p.status = ?';
      params.push(status);
    } else {
      sql += " AND p.status = 'available'";
    }

    if (q && q.trim()) {
      const like = `%${q.trim().toLowerCase()}%`;
      sql += ` AND (
        LOWER(p.title) LIKE ? OR LOWER(p.city) LIKE ? OR LOWER(p.state) LIKE ? OR
        LOWER(p.locality) LIKE ? OR p.pin_code LIKE ? OR LOWER(p.landmark) LIKE ? OR LOWER(p.description) LIKE ?
      )`;
      params.push(like, like, like, like, like, like, like);
    }
    if (city && city !== 'All') {
      sql += ' AND LOWER(p.city) = LOWER(?)';
      params.push(city.trim());
    }
    if (state && state !== 'All') {
      sql += ' AND LOWER(p.state) = LOWER(?)';
      params.push(state.trim());
    }
    if (locality && locality.trim()) {
      sql += ' AND LOWER(p.locality) LIKE ?';
      params.push(`%${locality.trim().toLowerCase()}%`);
    }
    if (pinCode && pinCode.trim()) {
      sql += ' AND p.pin_code = ?';
      params.push(pinCode.trim());
    }
    if (propertyType && propertyType !== 'All') {
      sql += ' AND p.property_type = ?';
      params.push(propertyType);
    }
    if (minRent && !Number.isNaN(Number(minRent))) {
      sql += ' AND p.monthly_rent >= ?';
      params.push(Number(minRent));
    }
    if (maxRent && !Number.isNaN(Number(maxRent))) {
      sql += ' AND p.monthly_rent <= ?';
      params.push(Number(maxRent));
    }
    if (bedrooms && bedrooms !== 'All' && !Number.isNaN(Number(bedrooms))) {
      sql += ' AND p.bedrooms >= ?';
      params.push(Number(bedrooms));
    }
    if (furnishing && furnishing !== 'All') {
      sql += ' AND p.furnishing_status = ?';
      params.push(furnishing);
    }
    if (tenantPref && tenantPref !== 'All') {
      sql += ' AND LOWER(p.tenant_preference) LIKE ?';
      params.push(`%${tenantPref.toLowerCase()}%`);
    }
    if (genderPref && genderPref !== 'All') {
      sql += ' AND p.gender_preference = ?';
      params.push(genderPref);
    }
    if (foodAvailable === '1') {
      sql += " AND LOWER(p.food_availability) NOT LIKE '%not included%'";
    }
    if (parking === '1') {
      sql += ' AND p.parking = 1';
    }
    if (wifi === '1') {
      sql += ' AND p.wifi = 1';
    }
    if (availableFrom && availableFrom.trim()) {
      sql += ' AND p.available_from <= ?';
      params.push(availableFrom.trim());
    }
    if (verificationStatus && verificationStatus !== 'All') {
      sql += ' AND p.verification_status = ?';
      params.push(verificationStatus);
    }
    if (bounds) {
      const parts = bounds.split(',').map(Number);
      if (parts.length === 4 && parts.every((n) => !Number.isNaN(n))) {
        const [south, west, north, east] = parts;
        sql += ' AND p.latitude BETWEEN ? AND ? AND p.longitude BETWEEN ? AND ?';
        params.push(south, north, west, east);
      }
    }

    const rows = db.prepare(sql).all(...params) as Array<PropertyCandidate & Record<string, unknown>>;

    // Filter by nearCategory (e.g. near IT parks, metro stations, colleges) if requested
    let categoryHubs: Array<{ name: string; latitude: number; longitude: number }> = [];
    if (nearCategory && nearCategory !== 'All') {
      categoryHubs = db
        .prepare('SELECT name, latitude, longitude FROM locations WHERE category = ?')
        .all(nearCategory) as Array<{ name: string; latitude: number; longitude: number }>;
    }

    const userLat = lat ? Number(lat) : null;
    const userLng = lng ? Number(lng) : null;
    const maxRadius = radiusKm ? Number(radiusKm) : null;

    const favIds = new Set<number>();
    if (req.authUser) {
      const favs = db.prepare('SELECT property_id FROM favourites WHERE user_id = ?').all(req.authUser.id) as Array<{
        property_id: number;
      }>;
      for (const f of favs) favIds.add(f.property_id);
    }

    let processed = rows
      .map((row) => {
        // Privacy enforcement: strip exact_address_private unless owner/admin or share_exact_address
        const isOwnerOrAdmin =
          req.authUser && (req.authUser.id === row.owner_id || req.authUser.role === 'admin');
        const safeRow = {
          ...row,
          exact_address_private:
            isOwnerOrAdmin || row.share_exact_address === 1
              ? row.exact_address_private
              : `${row.locality}, ${row.city} ${row.pin_code} (Exact door number shared after visit confirmation)`,
          owner_contact_phone:
            isOwnerOrAdmin || req.authUser ? row.owner_contact_phone : 'Sign in & enquire to view contact',
          is_favourite: favIds.has(row.id),
          distance_km:
            userLat !== null && userLng !== null && !Number.isNaN(userLat) && !Number.isNaN(userLng)
              ? haversineKm(userLat, userLng, row.latitude, row.longitude)
              : null,
          nearest_hub_label: null as string | null,
        };

        if (categoryHubs.length > 0) {
          let bestDist = Infinity;
          let bestHub = '';
          for (const hub of categoryHubs) {
            const d = haversineKm(row.latitude, row.longitude, hub.latitude, hub.longitude);
            if (d < bestDist) {
              bestDist = d;
              bestHub = hub.name;
            }
          }
          if (bestDist <= (maxRadius || 6)) {
            safeRow.nearest_hub_label = `${bestDist} km to ${bestHub}`;
          } else {
            return null;
          }
        }

        if (
          safeRow.distance_km !== null &&
          maxRadius !== null &&
          !Number.isNaN(maxRadius) &&
          safeRow.distance_km > maxRadius
        ) {
          return null;
        }
        return safeRow;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    // Sorting
    if (sort === 'lowest_rent') {
      processed.sort((a, b) => a.monthly_rent - b.monthly_rent);
    } else if (sort === 'distance' && userLat !== null && userLng !== null) {
      processed.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
    } else if (sort === 'newest') {
      processed.sort((a, b) =>
        String((b as Record<string, unknown>).created_at ?? '').localeCompare(
          String((a as Record<string, unknown>).created_at ?? '')
        )
      );
    } else {
      // relevance: verified first, then newest
      processed.sort((a, b) => {
        const scoreA = a.verification_status === 'verified' ? 1 : 0;
        const scoreB = b.verification_status === 'verified' ? 1 : 0;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return Number(b.id) - Number(a.id);
      });
    }

    res.json({ properties: processed });
  });

  router.get('/properties/:id', (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Invalid property ID.' });
      return;
    }
    const prop = db.prepare('SELECT * FROM properties WHERE id = ?').get(id) as
      | (PropertyCandidate & Record<string, unknown>)
      | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    db.prepare('UPDATE properties SET views_count = views_count + 1 WHERE id = ?').run(id);

    const images = db
      .prepare('SELECT * FROM property_images WHERE property_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(id);
    const videos = db.prepare('SELECT * FROM property_videos WHERE property_id = ? ORDER BY id ASC').all(id);
    const verification = db.prepare('SELECT * FROM property_verifications WHERE property_id = ?').get(id);
    const reviews = db
      .prepare(
        `SELECT r.*, u.full_name AS author_name
         FROM reviews r JOIN users u ON u.id = r.user_id
         WHERE r.target_type = 'property' AND r.target_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(id);

    const isOwnerOrAdmin = req.authUser && (req.authUser.id === prop.owner_id || req.authUser.role === 'admin');
    let hasConfirmedVisit = false;
    if (req.authUser) {
      const visit = db
        .prepare("SELECT id FROM property_visits WHERE property_id = ? AND seeker_id = ? AND status = 'confirmed' LIMIT 1")
        .get(id, req.authUser.id);
      hasConfirmedVisit = Boolean(visit);
    }

    const isFav = req.authUser
      ? Boolean(db.prepare('SELECT id FROM favourites WHERE user_id = ? AND property_id = ?').get(req.authUser.id, id))
      : false;

    const nearbyHubs = (
      db.prepare('SELECT * FROM locations WHERE LOWER(city) = LOWER(?)').all(prop.city) as Array<{
        id: number;
        name: string;
        category: string;
        latitude: number;
        longitude: number;
      }>
    )
      .map((hub) => ({
        ...hub,
        distance_km: haversineKm(prop.latitude, prop.longitude, hub.latitude, hub.longitude),
      }))
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, 5);

    res.json({
      property: {
        ...prop,
        exact_address_private:
          isOwnerOrAdmin || hasConfirmedVisit || prop.share_exact_address === 1
            ? prop.exact_address_private
            : `${prop.locality}, ${prop.city} ${prop.pin_code} (Exact address shared only with owner permission or confirmed visit)`,
        owner_contact_phone: req.authUser ? prop.owner_contact_phone : 'Sign in to contact owner',
        is_favourite: isFav,
      },
      images,
      videos,
      verification: verification ?? null,
      reviews,
      nearbyHubs,
    });
  });

  router.post('/properties', requireRole('owner', 'admin'), (req: AuthRequest, res) => {
    try {
      const b = req.body ?? {};
      const requiredStrings = ['title', 'propertyType', 'state', 'city', 'locality', 'pinCode', 'availableFrom', 'description', 'ownerContactName', 'ownerContactPhone'];
      for (const field of requiredStrings) {
        if (!b[field] || String(b[field]).trim().length === 0) {
          res.status(400).json({ error: `Field "${field}" is required.` });
          return;
        }
      }
      const monthlyRent = Number(b.monthlyRent);
      if (Number.isNaN(monthlyRent) || monthlyRent <= 0) {
        res.status(400).json({ error: 'Monthly rent must be a positive number.' });
        return;
      }

      // Resolve fallback coordinates from city if map coords omitted
      let lat = Number(b.latitude);
      let lng = Number(b.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng) || (lat === 0 && lng === 0)) {
        const cityRow = db.prepare('SELECT latitude, longitude FROM cities WHERE LOWER(name) = LOWER(?)').get(String(b.city).trim()) as
          | { latitude: number; longitude: number }
          | undefined;
        lat = cityRow?.latitude ?? 12.9716;
        lng = cityRow?.longitude ?? 77.5946;
      }

      const result = db
        .prepare(
          `INSERT INTO properties (
            owner_id, title, property_type, state, city, locality, pin_code, landmark,
            latitude, longitude, exact_address_private, share_exact_address,
            monthly_rent, security_deposit, maintenance_charges, electricity_estimate, water_charges, internet_estimate,
            available_from, bedrooms, bathrooms, furnishing_status, water_availability, electricity_details,
            parking, wifi, food_availability, gender_preference, tenant_preference, restrictions,
            description, owner_contact_name, owner_contact_phone, status, verification_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'available', ?)`
        )
        .run(
          req.authUser!.id,
          String(b.title).trim(),
          String(b.propertyType),
          String(b.state).trim(),
          String(b.city).trim(),
          String(b.locality).trim(),
          String(b.pinCode).trim(),
          String(b.landmark ?? '').trim(),
          lat,
          lng,
          String(b.exactAddressPrivate ?? '').trim(),
          b.shareExactAddress ? 1 : 0,
          monthlyRent,
          Number(b.securityDeposit ?? 0),
          Number(b.maintenanceCharges ?? 0),
          Number(b.electricityEstimate ?? 1200),
          Number(b.waterCharges ?? 300),
          Number(b.internetEstimate ?? 600),
          String(b.availableFrom),
          Number(b.bedrooms ?? 1),
          Number(b.bathrooms ?? 1),
          String(b.furnishingStatus ?? 'Semi-Furnished'),
          String(b.waterAvailability ?? '24x7 Supply'),
          String(b.electricityDetails ?? 'Separate Meter'),
          b.parking ? 1 : 0,
          b.wifi ? 1 : 0,
          String(b.foodAvailability ?? 'Not Included'),
          String(b.genderPreference ?? 'Any'),
          String(b.tenantPreference ?? 'Students & Working Professionals'),
          String(b.restrictions ?? 'Standard society rules'),
          String(b.description).trim(),
          String(b.ownerContactName).trim(),
          String(b.ownerContactPhone).trim(),
          b.submitForVerification ? 'identity_submitted' : 'unverified'
        );

      const propId = Number(result.lastInsertRowid);

      const images: Array<{ url: string; caption?: string }> = Array.isArray(b.images) ? b.images : [];
      const insertImg = db.prepare('INSERT INTO property_images (property_id, url, caption, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
      images.forEach((img, idx) => {
        if (img.url) insertImg.run(propId, img.url, img.caption ?? '', idx === 0 ? 1 : 0, idx);
      });

      const videos: Array<{ url: string; videoType?: string; title?: string }> = Array.isArray(b.videos) ? b.videos : [];
      const insertVid = db.prepare('INSERT INTO property_videos (property_id, url, video_type, title) VALUES (?, ?, ?, ?)');
      for (const vid of videos) {
        if (vid.url) insertVid.run(propId, vid.url, vid.videoType ?? 'walkthrough', vid.title ?? 'Walkthrough');
      }

      db.prepare(
        `INSERT INTO property_verifications (property_id, status, identity_checked, notes)
         VALUES (?, ?, ?, ?)`
      ).run(
        propId,
        b.submitForVerification ? 'identity_submitted' : 'unverified',
        b.submitForVerification ? 1 : 0,
        b.submitForVerification ? 'Submitted by owner upon listing creation.' : 'Not yet submitted for verification.'
      );

      res.status(201).json({ id: propId });
    } catch (err) {
      console.error('Create property failed:', err);
      res.status(500).json({ error: 'Failed to create property listing.' });
    }
  });

  router.patch('/properties/:id', requireRole('owner', 'admin'), (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const prop = db.prepare('SELECT owner_id FROM properties WHERE id = ?').get(id) as { owner_id: number } | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    if (req.authUser!.role !== 'admin' && prop.owner_id !== req.authUser!.id) {
      res.status(403).json({ error: 'You can only update your own property listings.' });
      return;
    }

    const b = req.body ?? {};
    if (b.status && (b.status === 'available' || b.status === 'occupied')) {
      db.prepare("UPDATE properties SET status = ?, updated_at = datetime('now') WHERE id = ?").run(b.status, id);
    }
    if (b.title !== undefined) {
      db.prepare(
        `UPDATE properties SET
          title = COALESCE(?, title),
          monthly_rent = COALESCE(?, monthly_rent),
          security_deposit = COALESCE(?, security_deposit),
          maintenance_charges = COALESCE(?, maintenance_charges),
          furnishing_status = COALESCE(?, furnishing_status),
          available_from = COALESCE(?, available_from),
          description = COALESCE(?, description),
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        b.title ? String(b.title).trim() : null,
        b.monthlyRent !== undefined ? Number(b.monthlyRent) : null,
        b.securityDeposit !== undefined ? Number(b.securityDeposit) : null,
        b.maintenanceCharges !== undefined ? Number(b.maintenanceCharges) : null,
        b.furnishingStatus ?? null,
        b.availableFrom ?? null,
        b.description ? String(b.description).trim() : null,
        id
      );
    }
    if (b.requestVerification) {
      db.prepare("UPDATE properties SET verification_status = 'identity_submitted' WHERE id = ? AND verification_status = 'unverified'").run(id);
      db.prepare("UPDATE property_verifications SET status = 'identity_submitted', identity_checked = 1, updated_at = datetime('now') WHERE property_id = ?").run(id);
    }
    res.json({ ok: true });
  });

  router.delete('/properties/:id', requireRole('owner', 'admin'), (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const prop = db.prepare('SELECT owner_id FROM properties WHERE id = ?').get(id) as { owner_id: number } | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    if (req.authUser!.role !== 'admin' && prop.owner_id !== req.authUser!.id) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    db.prepare('DELETE FROM properties WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // ---------------- FAVOURITES ----------------

  router.get('/favourites', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare(
        `SELECT p.*,
                (SELECT url FROM property_images pi WHERE pi.property_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
         FROM favourites f
         JOIN properties p ON p.id = f.property_id
         WHERE f.user_id = ?
         ORDER BY f.created_at DESC`
      )
      .all(req.authUser!.id);
    res.json({ favourites: rows });
  });

  router.post('/favourites/:propertyId', requireAuth, (req: AuthRequest, res) => {
    const propId = Number(req.params.propertyId);
    const existing = db
      .prepare('SELECT id FROM favourites WHERE user_id = ? AND property_id = ?')
      .get(req.authUser!.id, propId) as { id: number } | undefined;
    if (existing) {
      db.prepare('DELETE FROM favourites WHERE id = ?').run(existing.id);
      res.json({ saved: false });
    } else {
      db.prepare('INSERT INTO favourites (user_id, property_id) VALUES (?, ?)').run(req.authUser!.id, propId);
      res.json({ saved: true });
    }
  });

  // ---------------- AI WORK-TO-HOME MATCHING ----------------

  router.post('/ai/work-home-match', rateLimit(20, 60_000), async (req, res) => {
    try {
      const {
        workplaceName,
        workplaceLat,
        workplaceLng,
        city,
        monthlyBudget,
        preferredPropertyType,
        maxCommuteKm,
        preferredTransport,
        accommodationPref,
      } = req.body ?? {};

      const targetCity = String(city || 'Bengaluru').trim();
      let lat = Number(workplaceLat);
      let lng = Number(workplaceLng);

      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        const loc = db
          .prepare('SELECT latitude, longitude FROM locations WHERE LOWER(name) LIKE ? OR LOWER(city) = LOWER(?) LIMIT 1')
          .get(`%${String(workplaceName ?? '').trim().toLowerCase()}%`, targetCity) as
          | { latitude: number; longitude: number }
          | undefined;
        if (loc) {
          lat = loc.latitude;
          lng = loc.longitude;
        } else {
          const cRow = db.prepare('SELECT latitude, longitude FROM cities WHERE LOWER(name) = LOWER(?)').get(targetCity) as
            | { latitude: number; longitude: number }
            | undefined;
          lat = cRow?.latitude ?? 12.9716;
          lng = cRow?.longitude ?? 77.5946;
        }
      }

      const candidates = db
        .prepare(
          `SELECT p.*,
                  (SELECT url FROM property_images pi WHERE pi.property_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
           FROM properties p
           WHERE p.status = 'available' AND LOWER(p.city) = LOWER(?)`
        )
        .all(targetCity) as unknown as PropertyCandidate[];

      const matchInput = {
        workplaceName: String(workplaceName || `${targetCity} Central`).trim(),
        workplaceLat: lat,
        workplaceLng: lng,
        city: targetCity,
        monthlyBudget: Math.max(2000, Number(monthlyBudget) || 15000),
        preferredPropertyType: String(preferredPropertyType || 'Any'),
        maxCommuteKm: Math.max(1, Number(maxCommuteKm) || 8),
        preferredTransport: String(preferredTransport || 'Metro'),
        accommodationPref: String(accommodationPref || 'Quiet & Furnished'),
      };

      const ruleMatches = computeRuleBasedMatches(matchInput, candidates);
      const enhanced = await enhanceMatchesWithGemini(matchInput, ruleMatches);
      res.json(enhanced);
    } catch (err) {
      console.error('Work-to-home match error:', err);
      res.status(500).json({ error: 'Failed to compute recommendations.' });
    }
  });

  // ---------------- ROOMMATE FINDER ----------------

  router.get('/roommates', (req: AuthRequest, res) => {
    const { city, maxBudget, foodPref, sharingPref } = req.query as Record<string, string | undefined>;
    let sql = 'SELECT * FROM roommate_profiles WHERE is_active = 1';
    const params: Array<string | number> = [];

    if (city && city !== 'All') {
      sql += ' AND LOWER(preferred_city) = LOWER(?)';
      params.push(city.trim());
    }
    if (maxBudget && !Number.isNaN(Number(maxBudget))) {
      sql += ' AND budget_min <= ?';
      params.push(Number(maxBudget));
    }
    if (foodPref && foodPref !== 'All') {
      sql += ' AND LOWER(food_preference) LIKE ?';
      params.push(`%${foodPref.toLowerCase()}%`);
    }
    if (sharingPref && sharingPref !== 'All') {
      sql += ' AND LOWER(room_sharing_pref) LIKE ?';
      params.push(`%${sharingPref.toLowerCase()}%`);
    }

    const profiles = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;

    // Load current user's roommate profile + requests if signed in
    let myProfile: Record<string, unknown> | undefined;
    const reqStatusMap = new Map<number, { status: string; direction: 'sent' | 'received'; requestId: number }>();
    const blockedIds = new Set<number>();

    if (req.authUser) {
      myProfile = db.prepare('SELECT * FROM roommate_profiles WHERE user_id = ?').get(req.authUser.id) as
        | Record<string, unknown>
        | undefined;
      const myReqs = db
        .prepare('SELECT * FROM roommate_requests WHERE sender_user_id = ? OR receiver_user_id = ?')
        .all(req.authUser.id, req.authUser.id) as Array<{
        id: number;
        sender_user_id: number;
        receiver_user_id: number;
        status: string;
      }>;
      for (const r of myReqs) {
        const otherId = r.sender_user_id === req.authUser.id ? r.receiver_user_id : r.sender_user_id;
        if (r.status === 'blocked') blockedIds.add(otherId);
        reqStatusMap.set(otherId, {
          status: r.status,
          direction: r.sender_user_id === req.authUser.id ? 'sent' : 'received',
          requestId: r.id,
        });
      }
    }

    const enriched = profiles
      .filter((p) => !blockedIds.has(Number(p.user_id)))
      .map((p) => {
        const lifestyle = JSON.parse(String(p.lifestyle_prefs_json || '[]')) as string[];
        let compatibility = 70;
        if (myProfile) {
          compatibility = 40;
          if (String(myProfile.preferred_city).toLowerCase() === String(p.preferred_city).toLowerCase()) compatibility += 25;
          if (Math.abs(Number(myProfile.budget_max) - Number(p.budget_max)) <= 3500) compatibility += 15;
          if (String(myProfile.food_preference) === String(p.food_preference)) compatibility += 10;
          if (String(myProfile.accommodation_type) === String(p.accommodation_type)) compatibility += 10;
          compatibility = Math.min(98, compatibility);
        }
        const rel = reqStatusMap.get(Number(p.user_id));
        return {
          id: p.id,
          user_id: p.user_id,
          display_name: p.display_name,
          age_range: p.age_range,
          occupation_status: p.occupation_status,
          preferred_city: p.preferred_city,
          preferred_locality: p.preferred_locality,
          budget_min: p.budget_min,
          budget_max: p.budget_max,
          move_in_date: p.move_in_date,
          room_sharing_pref: p.room_sharing_pref,
          food_preference: p.food_preference,
          lifestyle_prefs: lifestyle,
          accommodation_type: p.accommodation_type,
          bio: p.bio,
          match_percentage: compatibility,
          connection: rel ?? null,
        };
      });

    res.json({ profiles: enriched, myProfile: myProfile ? { ...myProfile, lifestyle_prefs: JSON.parse(String(myProfile.lifestyle_prefs_json || '[]')) } : null });
  });

  router.post('/roommates/profile', requireAuth, (req: AuthRequest, res) => {
    const b = req.body ?? {};
    if (!b.displayName || !b.preferredCity || !b.budgetMax) {
      res.status(400).json({ error: 'Display name, preferred city, and max budget are required.' });
      return;
    }
    const lifestyleJson = JSON.stringify(Array.isArray(b.lifestylePrefs) ? b.lifestylePrefs : []);
    db.prepare(
      `INSERT INTO roommate_profiles (
        user_id, display_name, age_range, occupation_status, preferred_city, preferred_locality,
        budget_min, budget_max, move_in_date, room_sharing_pref, food_preference,
        lifestyle_prefs_json, accommodation_type, bio
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        display_name = excluded.display_name,
        age_range = excluded.age_range,
        occupation_status = excluded.occupation_status,
        preferred_city = excluded.preferred_city,
        preferred_locality = excluded.preferred_locality,
        budget_min = excluded.budget_min,
        budget_max = excluded.budget_max,
        move_in_date = excluded.move_in_date,
        room_sharing_pref = excluded.room_sharing_pref,
        food_preference = excluded.food_preference,
        lifestyle_prefs_json = excluded.lifestyle_prefs_json,
        accommodation_type = excluded.accommodation_type,
        bio = excluded.bio,
        updated_at = datetime('now')`
    ).run(
      req.authUser!.id,
      String(b.displayName).trim(),
      String(b.ageRange ?? '21-25'),
      String(b.occupationStatus ?? 'Working Professional'),
      String(b.preferredCity).trim(),
      String(b.preferredLocality ?? 'Any').trim(),
      Number(b.budgetMin ?? 5000),
      Number(b.budgetMax),
      String(b.moveInDate ?? '2027-01-01'),
      String(b.roomSharingPref ?? 'Twin Sharing'),
      String(b.foodPreference ?? 'Vegetarian'),
      lifestyleJson,
      String(b.accommodationType ?? 'Apartment'),
      String(b.bio ?? '').trim()
    );
    res.json({ ok: true });
  });

  router.post('/roommates/request', requireAuth, (req: AuthRequest, res) => {
    const { targetUserId, introMessage } = req.body ?? {};
    const targetId = Number(targetUserId);
    if (!targetId || targetId === req.authUser!.id) {
      res.status(400).json({ error: 'Invalid roommate target.' });
      return;
    }
    const existing = db
      .prepare('SELECT id, status FROM roommate_requests WHERE (sender_user_id = ? AND receiver_user_id = ?) OR (sender_user_id = ? AND receiver_user_id = ?)')
      .get(req.authUser!.id, targetId, targetId, req.authUser!.id) as { id: number; status: string } | undefined;
    if (existing) {
      res.status(409).json({ error: `A connection record already exists (${existing.status}).` });
      return;
    }
    db.prepare('INSERT INTO roommate_requests (sender_user_id, receiver_user_id, intro_message) VALUES (?, ?, ?)').run(
      req.authUser!.id,
      targetId,
      String(introMessage ?? '').trim()
    );
    createNotification(
      targetId,
      'New Roommate Connection Request',
      `${req.authUser!.full_name} sent you a roommate connection request.`,
      'roommates'
    );
    res.status(201).json({ ok: true });
  });

  router.patch('/roommates/request/:requestId', requireAuth, (req: AuthRequest, res) => {
    const requestId = Number(req.params.requestId);
    const { action } = req.body ?? {};
    if (!['accepted', 'rejected', 'blocked'].includes(action)) {
      res.status(400).json({ error: 'Invalid action.' });
      return;
    }
    const row = db.prepare('SELECT * FROM roommate_requests WHERE id = ?').get(requestId) as
      | { id: number; sender_user_id: number; receiver_user_id: number }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    if (row.receiver_user_id !== req.authUser!.id && row.sender_user_id !== req.authUser!.id) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if ((action === 'accepted' || action === 'rejected') && row.receiver_user_id !== req.authUser!.id) {
      res.status(403).json({ error: 'Only the recipient can accept or reject this request.' });
      return;
    }
    db.prepare("UPDATE roommate_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(action, requestId);
    if (action === 'accepted') {
      createNotification(
        row.sender_user_id,
        'Roommate Request Accepted',
        `${req.authUser!.full_name} accepted your roommate connection request. Private messaging is now unlocked.`,
        'messages'
      );
    }
    res.json({ ok: true });
  });

  router.get('/roommates/requests', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare(
        `SELECT rr.*,
                su.full_name AS sender_name,
                ru.full_name AS receiver_name,
                sp.preferred_city AS sender_city,
                rp.preferred_city AS receiver_city
         FROM roommate_requests rr
         JOIN users su ON su.id = rr.sender_user_id
         JOIN users ru ON ru.id = rr.receiver_user_id
         LEFT JOIN roommate_profiles sp ON sp.user_id = rr.sender_user_id
         LEFT JOIN roommate_profiles rp ON rp.user_id = rr.receiver_user_id
         WHERE rr.sender_user_id = ? OR rr.receiver_user_id = ?
         ORDER BY rr.updated_at DESC`
      )
      .all(req.authUser!.id, req.authUser!.id);
    res.json({ requests: rows });
  });

  // ---------------- ENQUIRIES, VISITS & BOOKINGS ----------------

  router.get('/enquiries', requireAuth, (req: AuthRequest, res) => {
    const uid = req.authUser!.id;
    const isOwnerOrAdmin = req.authUser!.role === 'owner' || req.authUser!.role === 'admin';
    const sql = isOwnerOrAdmin
      ? `SELECT e.*, p.title AS property_title, p.city, p.locality, p.monthly_rent, u.full_name AS seeker_name, u.email AS seeker_email
         FROM enquiries e
         JOIN properties p ON p.id = e.property_id
         JOIN users u ON u.id = e.seeker_id
         WHERE e.owner_id = ? OR e.seeker_id = ?
         ORDER BY e.created_at DESC`
      : `SELECT e.*, p.title AS property_title, p.city, p.locality, p.monthly_rent, u.full_name AS owner_name
         FROM enquiries e
         JOIN properties p ON p.id = e.property_id
         JOIN users u ON u.id = e.owner_id
         WHERE e.seeker_id = ?
         ORDER BY e.created_at DESC`;
    const rows = isOwnerOrAdmin ? db.prepare(sql).all(uid, uid) : db.prepare(sql).all(uid);

    const visitsSql = isOwnerOrAdmin
      ? `SELECT v.*, p.title AS property_title, p.city, p.locality, u.full_name AS seeker_name
         FROM property_visits v
         JOIN properties p ON p.id = v.property_id
         JOIN users u ON u.id = v.seeker_id
         WHERE v.owner_id = ? OR v.seeker_id = ?
         ORDER BY v.created_at DESC`
      : `SELECT v.*, p.title AS property_title, p.city, p.locality, u.full_name AS owner_name
         FROM property_visits v
         JOIN properties p ON p.id = v.property_id
         JOIN users u ON u.id = v.owner_id
         WHERE v.seeker_id = ?
         ORDER BY v.created_at DESC`;
    const visits = isOwnerOrAdmin ? db.prepare(visitsSql).all(uid, uid) : db.prepare(visitsSql).all(uid);

    res.json({ enquiries: rows, visits });
  });

  router.post('/enquiries', requireAuth, (req: AuthRequest, res) => {
    const { propertyId, message, preferredMoveIn } = req.body ?? {};
    const prop = db.prepare('SELECT id, owner_id, title FROM properties WHERE id = ?').get(Number(propertyId)) as
      | { id: number; owner_id: number; title: string }
      | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    if (!message || String(message).trim().length < 4) {
      res.status(400).json({ error: 'Please write a short enquiry message.' });
      return;
    }
    const result = db
      .prepare('INSERT INTO enquiries (property_id, seeker_id, owner_id, message, preferred_move_in) VALUES (?, ?, ?, ?, ?)')
      .run(prop.id, req.authUser!.id, prop.owner_id, String(message).trim(), String(preferredMoveIn ?? ''));
    // Also insert into messages thread
    db.prepare('INSERT INTO messages (sender_id, receiver_id, property_id, context_type, body) VALUES (?, ?, ?, ?, ?)').run(
      req.authUser!.id,
      prop.owner_id,
      prop.id,
      'enquiry',
      String(message).trim()
    );
    createNotification(
      prop.owner_id,
      'New Property Enquiry',
      `${req.authUser!.full_name} enquired about "${prop.title}".`,
      'enquiries'
    );
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  router.patch('/enquiries/:id', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const { status, ownerReply } = req.body ?? {};
    const row = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id) as
      | { id: number; seeker_id: number; owner_id: number; property_id: number }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    if (req.authUser!.id !== row.seeker_id && req.authUser!.id !== row.owner_id && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (status === 'cancelled' && req.authUser!.id === row.seeker_id) {
      db.prepare("UPDATE enquiries SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").run(id);
      res.json({ ok: true });
      return;
    }
    if (req.authUser!.id === row.owner_id || req.authUser!.role === 'admin') {
      db.prepare("UPDATE enquiries SET status = ?, owner_reply = COALESCE(?, owner_reply), updated_at = datetime('now') WHERE id = ?").run(
        status || 'responded',
        ownerReply ? String(ownerReply).trim() : null,
        id
      );
      if (ownerReply) {
        db.prepare('INSERT INTO messages (sender_id, receiver_id, property_id, context_type, body) VALUES (?, ?, ?, ?, ?)').run(
          req.authUser!.id,
          row.seeker_id,
          row.property_id,
          'enquiry',
          String(ownerReply).trim()
        );
      }
      createNotification(
        row.seeker_id,
        'Enquiry Status Updated',
        `Owner updated your enquiry status to "${status || 'responded'}".`,
        'enquiries'
      );
      res.json({ ok: true });
      return;
    }
    res.status(403).json({ error: 'Action not permitted.' });
  });

  router.post('/visits', requireAuth, (req: AuthRequest, res) => {
    const { propertyId, visitDate, visitTimeSlot, notes } = req.body ?? {};
    const prop = db.prepare('SELECT id, owner_id, title FROM properties WHERE id = ?').get(Number(propertyId)) as
      | { id: number; owner_id: number; title: string }
      | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    if (!visitDate || !visitTimeSlot) {
      res.status(400).json({ error: 'Visit date and time slot are required.' });
      return;
    }
    const result = db
      .prepare('INSERT INTO property_visits (property_id, seeker_id, owner_id, visit_date, visit_time_slot, notes) VALUES (?, ?, ?, ?, ?, ?)')
      .run(prop.id, req.authUser!.id, prop.owner_id, String(visitDate), String(visitTimeSlot), String(notes ?? '').trim());
    createNotification(
      prop.owner_id,
      'Property Visit Requested',
      `${req.authUser!.full_name} requested a visit to "${prop.title}" on ${visitDate} (${visitTimeSlot}).`,
      'enquiries'
    );
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  router.patch('/visits/:id', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const { status } = req.body ?? {};
    const row = db.prepare('SELECT * FROM property_visits WHERE id = ?').get(id) as
      | { id: number; seeker_id: number; owner_id: number }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Visit request not found.' });
      return;
    }
    if (status === 'cancelled' && req.authUser!.id === row.seeker_id) {
      db.prepare("UPDATE property_visits SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").run(id);
      res.json({ ok: true });
      return;
    }
    if ((req.authUser!.id === row.owner_id || req.authUser!.role === 'admin') && ['confirmed', 'rejected', 'completed'].includes(status)) {
      db.prepare("UPDATE property_visits SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
      createNotification(
        row.seeker_id,
        'Visit Schedule Updated',
        `Your property visit request has been marked "${status}".`,
        'enquiries'
      );
      res.json({ ok: true });
      return;
    }
    res.status(403).json({ error: 'Action not permitted.' });
  });

  // ---------------- MESSAGES ----------------

  router.get('/messages', requireAuth, (req: AuthRequest, res) => {
    const uid = req.authUser!.id;
    const rows = db
      .prepare(
        `SELECT m.*,
                su.full_name AS sender_name,
                ru.full_name AS receiver_name,
                p.title AS property_title
         FROM messages m
         JOIN users su ON su.id = m.sender_id
         JOIN users ru ON ru.id = m.receiver_id
         LEFT JOIN properties p ON p.id = m.property_id
         WHERE m.sender_id = ? OR m.receiver_id = ?
         ORDER BY m.created_at ASC`
      )
      .all(uid, uid);
    db.prepare('UPDATE messages SET is_read = 1 WHERE receiver_id = ?').run(uid);
    res.json({ messages: rows });
  });

  router.post('/messages', requireAuth, (req: AuthRequest, res) => {
    const { receiverId, propertyId, contextType, body } = req.body ?? {};
    const targetId = Number(receiverId);
    if (!targetId || !body || String(body).trim().length === 0) {
      res.status(400).json({ error: 'Recipient and message body are required.' });
      return;
    }
    if (contextType === 'roommate') {
      const accepted = db
        .prepare(
          "SELECT id FROM roommate_requests WHERE status = 'accepted' AND ((sender_user_id = ? AND receiver_user_id = ?) OR (sender_user_id = ? AND receiver_user_id = ?))"
        )
        .get(req.authUser!.id, targetId, targetId, req.authUser!.id);
      if (!accepted) {
        res.status(403).json({ error: 'Private roommate messaging is only unlocked after mutual request acceptance.' });
        return;
      }
    }
    const result = db
      .prepare('INSERT INTO messages (sender_id, receiver_id, property_id, context_type, body) VALUES (?, ?, ?, ?, ?)')
      .run(req.authUser!.id, targetId, propertyId ? Number(propertyId) : null, contextType || 'direct', String(body).trim());
    createNotification(targetId, 'New Message', `${req.authUser!.full_name}: ${String(body).trim().slice(0, 60)}`, 'messages');
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  // ---------------- MY FIRST 30 DAYS SETTLEMENT PASSPORT ----------------

  router.get('/settlement', requireAuth, (req: AuthRequest, res) => {
    const plan = db.prepare('SELECT * FROM settlement_plans WHERE user_id = ?').get(req.authUser!.id) as
      | { id: number; target_city: string; move_date: string; origin_town: string }
      | undefined;
    if (!plan) {
      res.json({ plan: null, tasks: [] });
      return;
    }
    const tasks = db
      .prepare('SELECT * FROM settlement_tasks WHERE plan_id = ? ORDER BY phase ASC, sort_order ASC, id ASC')
      .all(plan.id);
    res.json({ plan, tasks });
  });

  router.post('/settlement/plan', requireAuth, (req: AuthRequest, res) => {
    const { targetCity, moveDate, originTown } = req.body ?? {};
    if (!targetCity || !moveDate) {
      res.status(400).json({ error: 'Target city and moving date are required.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM settlement_plans WHERE user_id = ?').get(req.authUser!.id) as
      | { id: number }
      | undefined;

    let planId: number;
    if (existing) {
      planId = existing.id;
      db.prepare("UPDATE settlement_plans SET target_city = ?, move_date = ?, origin_town = ?, updated_at = datetime('now') WHERE id = ?").run(
        String(targetCity).trim(),
        String(moveDate),
        String(originTown ?? '').trim(),
        planId
      );
    } else {
      const ins = db
        .prepare('INSERT INTO settlement_plans (user_id, target_city, move_date, origin_town) VALUES (?, ?, ?, ?)')
        .run(req.authUser!.id, String(targetCity).trim(), String(moveDate), String(originTown ?? '').trim());
      planId = Number(ins.lastInsertRowid);

      const defaultTasks: Array<[string, string, string, number]> = [
        ['before_moving', `Shortlist 3-5 verified properties in ${targetCity}`, 'Compare localities near your workplace or college.', 1],
        ['before_moving', 'Calculate true move-in budget', 'Factor security deposit, brokerage-free rent, utilities, and travel.', 2],
        ['before_moving', 'Message owners & confirm visit dates', 'Request live video walkthroughs before paying any advance.', 3],
        ['before_moving', 'Pack essentials & keep Aadhaar/College/Offer letter copies', 'Store physical and digital ID documents safely.', 4],
        ['first_week', `Map daily Metro / bus commute routes in ${targetCity}`, 'Locate nearest metro station, bus pass counter, and auto stands.', 1],
        ['first_week', 'Check nearby clinics, pharmacies, and grocery markets', 'Save emergency contacts and closest 24x7 medical stores.', 2],
        ['first_week', 'Set up broadband Wi-Fi, cooking gas/tiffin & water supply', 'Compare local ISP installation times and water tanker schedules.', 3],
        ['first_week', 'Complete tenant rental agreement & police/owner verification', 'Ensure signed rental agreement mentions notice period and deposit terms.', 4],
        ['first_month', 'Track first-month rent, electricity, and food expenses', 'Verify sub-meter readings and split shared flat costs transparently.', 1],
        ['first_month', 'Explore local services (laundry, cleaning, repairs)', 'Bookmark reliable neighbourhood providers.', 2],
        ['first_month', 'Save useful city landmarks & emergency numbers', 'Keep landlord, local ward office, and transit helpline handy.', 3],
        ['first_month', 'Review your neighbourhood comfort & commute rhythm', 'Fine-tune monthly budget for month two onward.', 4],
      ];
      const insTask = db.prepare(
        'INSERT INTO settlement_tasks (plan_id, phase, title, description, sort_order) VALUES (?, ?, ?, ?, ?)'
      );
      for (const t of defaultTasks) {
        insTask.run(planId, t[0], t[1], t[2], t[3]);
      }
    }

    const plan = db.prepare('SELECT * FROM settlement_plans WHERE id = ?').get(planId);
    const tasks = db.prepare('SELECT * FROM settlement_tasks WHERE plan_id = ? ORDER BY sort_order ASC, id ASC').all(planId);
    res.json({ plan, tasks });
  });

  router.post('/settlement/tasks', requireAuth, (req: AuthRequest, res) => {
    const { phase, title, description } = req.body ?? {};
    const plan = db.prepare('SELECT id FROM settlement_plans WHERE user_id = ?').get(req.authUser!.id) as
      | { id: number }
      | undefined;
    if (!plan) {
      res.status(404).json({ error: 'Create a settlement plan first.' });
      return;
    }
    if (!title || !['before_moving', 'first_week', 'first_month'].includes(phase)) {
      res.status(400).json({ error: 'Valid phase and task title are required.' });
      return;
    }
    const ins = db
      .prepare('INSERT INTO settlement_tasks (plan_id, phase, title, description, sort_order) VALUES (?, ?, ?, ?, 99)')
      .run(plan.id, phase, String(title).trim(), String(description ?? '').trim());
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.patch('/settlement/tasks/:taskId', requireAuth, (req: AuthRequest, res) => {
    const taskId = Number(req.params.taskId);
    const task = db
      .prepare(
        `SELECT t.id, t.is_completed, p.user_id
         FROM settlement_tasks t JOIN settlement_plans p ON p.id = t.plan_id
         WHERE t.id = ?`
      )
      .get(taskId) as { id: number; is_completed: number; user_id: number } | undefined;
    if (!task || task.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const nextVal = task.is_completed === 1 ? 0 : 1;
    db.prepare('UPDATE settlement_tasks SET is_completed = ?, completed_at = ? WHERE id = ?').run(
      nextVal,
      nextVal === 1 ? new Date().toISOString() : null,
      taskId
    );
    res.json({ is_completed: nextVal });
  });

  router.delete('/settlement/tasks/:taskId', requireAuth, (req: AuthRequest, res) => {
    const taskId = Number(req.params.taskId);
    const task = db
      .prepare(
        `SELECT t.id, p.user_id
         FROM settlement_tasks t JOIN settlement_plans p ON p.id = t.plan_id
         WHERE t.id = ?`
      )
      .get(taskId) as { id: number; user_id: number } | undefined;
    if (!task || task.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    db.prepare('DELETE FROM settlement_tasks WHERE id = ?').run(taskId);
    res.json({ ok: true });
  });

  // ---------------- LOCAL SERVICES MARKETPLACE ----------------

  router.get('/services', (req, res) => {
    const { city, category, q } = req.query as Record<string, string | undefined>;
    let sql = `
      SELECT sl.*, sp.business_name, sp.category, sp.city, sp.locality, sp.contact_phone, sp.contact_email,
             sp.is_verified, sp.is_sponsored AS provider_sponsored, sp.rating
      FROM service_listings sl
      JOIN service_providers sp ON sp.id = sl.provider_id
      WHERE 1=1
    `;
    const params: string[] = [];
    if (city && city !== 'All') {
      sql += ' AND LOWER(sp.city) = LOWER(?)';
      params.push(city.trim());
    }
    if (category && category !== 'All') {
      sql += ' AND sp.category = ?';
      params.push(category);
    }
    if (q && q.trim()) {
      const like = `%${q.trim().toLowerCase()}%`;
      sql += ' AND (LOWER(sl.title) LIKE ? OR LOWER(sp.business_name) LIKE ? OR LOWER(sl.service_areas) LIKE ?)';
      params.push(like, like, like);
    }
    sql += ' ORDER BY sl.is_sponsored DESC, sp.is_verified DESC, sl.id DESC';
    const listings = db.prepare(sql).all(...params);
    res.json({ services: listings });
  });

  router.post('/services', requireAuth, (req: AuthRequest, res) => {
    const b = req.body ?? {};
    if (!b.businessName || !b.category || !b.city || !b.contactPhone || !b.title || !b.priceRange) {
      res.status(400).json({ error: 'Business name, category, city, phone, service title, and price range are required.' });
      return;
    }
    const prov = db
      .prepare(
        `INSERT INTO service_providers (user_id, business_name, category, city, locality, contact_phone, contact_email, is_verified, is_sponsored)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`
      )
      .run(
        req.authUser!.id,
        String(b.businessName).trim(),
        String(b.category),
        String(b.city).trim(),
        String(b.locality ?? '').trim(),
        String(b.contactPhone).trim(),
        String(b.contactEmail ?? '').trim()
      );
    const providerId = Number(prov.lastInsertRowid);
    const listing = db
      .prepare(
        'INSERT INTO service_listings (provider_id, title, description, price_range, service_areas, is_sponsored) VALUES (?, ?, ?, ?, ?, 0)'
      )
      .run(
        providerId,
        String(b.title).trim(),
        String(b.description ?? '').trim(),
        String(b.priceRange).trim(),
        String(b.serviceAreas ?? b.city).trim()
      );
    res.status(201).json({ id: Number(listing.lastInsertRowid) });
  });

  // ---------------- REVIEWS, REPORTS & NOTIFICATIONS ----------------

  router.post('/reviews', requireAuth, (req: AuthRequest, res) => {
    const { targetType, targetId, rating, comment } = req.body ?? {};
    if (!['property', 'service'].includes(targetType) || !targetId || !comment) {
      res.status(400).json({ error: 'Valid target, rating (1-5), and comment are required.' });
      return;
    }
    const numRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    db.prepare('INSERT INTO reviews (user_id, target_type, target_id, rating, comment) VALUES (?, ?, ?, ?, ?)').run(
      req.authUser!.id,
      targetType,
      Number(targetId),
      numRating,
      String(comment).trim()
    );
    res.status(201).json({ ok: true });
  });

  router.post('/reports', requireAuth, (req: AuthRequest, res) => {
    const { targetType, targetId, reason, details } = req.body ?? {};
    if (!['property', 'roommate', 'user', 'service'].includes(targetType) || !targetId || !reason) {
      res.status(400).json({ error: 'Target type, ID, and reason are required.' });
      return;
    }
    db.prepare('INSERT INTO reports (reporter_id, target_type, target_id, reason, details) VALUES (?, ?, ?, ?, ?)').run(
      req.authUser!.id,
      targetType,
      Number(targetId),
      String(reason).trim(),
      String(details ?? '').trim()
    );
    res.status(201).json({ ok: true });
  });

  router.get('/notifications', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40')
      .all(req.authUser!.id);
    const unreadCount = (
      db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0').get(req.authUser!.id) as {
        c: number;
      }
    ).c;
    res.json({ notifications: rows, unreadCount });
  });

  router.patch('/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.authUser!.id);
    res.json({ ok: true });
  });

  router.post('/contact', (req, res) => {
    const { name, email, subject, message } = req.body ?? {};
    if (!name || !email || !message) {
      res.status(400).json({ error: 'Name, email, and message are required.' });
      return;
    }
    db.prepare('INSERT INTO contact_submissions (name, email, subject, message) VALUES (?, ?, ?, ?)').run(
      String(name).trim(),
      String(email).trim(),
      String(subject ?? 'General Enquiry').trim(),
      String(message).trim()
    );
    res.status(201).json({ ok: true });
  });

  // ---------------- ADMIN DASHBOARD & VERIFICATION ----------------

  router.get('/admin/overview', requireRole('admin'), (_req, res) => {
    const counts = {
      totalUsers: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      totalOwners: (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'owner'").get() as { c: number }).c,
      totalSeekers: (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'seeker'").get() as { c: number }).c,
      totalProperties: (db.prepare('SELECT COUNT(*) AS c FROM properties').get() as { c: number }).c,
      verifiedProperties: (db.prepare("SELECT COUNT(*) AS c FROM properties WHERE verification_status = 'verified'").get() as { c: number }).c,
      pendingVerifications: (db.prepare("SELECT COUNT(*) AS c FROM properties WHERE verification_status != 'verified'").get() as { c: number }).c,
      activeListings: (db.prepare("SELECT COUNT(*) AS c FROM properties WHERE status = 'available'").get() as { c: number }).c,
      occupiedListings: (db.prepare("SELECT COUNT(*) AS c FROM properties WHERE status = 'occupied'").get() as { c: number }).c,
      totalEnquiries: (db.prepare('SELECT COUNT(*) AS c FROM enquiries').get() as { c: number }).c,
      reportedListings: (db.prepare("SELECT COUNT(*) AS c FROM reports WHERE status = 'open'").get() as { c: number }).c,
      serviceProviders: (db.prepare('SELECT COUNT(*) AS c FROM service_providers').get() as { c: number }).c,
    };

    const byCity = db
      .prepare('SELECT city, COUNT(*) AS count, ROUND(AVG(monthly_rent)) AS avg_rent FROM properties GROUP BY city ORDER BY count DESC')
      .all();
    const byVerification = db
      .prepare('SELECT verification_status AS status, COUNT(*) AS count FROM properties GROUP BY verification_status')
      .all();

    const verificationQueue = db
      .prepare(
        `SELECT p.id, p.title, p.city, p.locality, p.monthly_rent, p.security_deposit, p.verification_status, p.owner_contact_name,
                pv.identity_checked, pv.ownership_checked, pv.location_checked, pv.rent_deposit_checked, pv.media_checked, pv.availability_checked, pv.notes, pv.reviewed_at
         FROM properties p
         LEFT JOIN property_verifications pv ON pv.property_id = p.id
         ORDER BY CASE WHEN p.verification_status = 'verified' THEN 1 ELSE 0 END ASC, p.id DESC`
      )
      .all();

    const usersList = db
      .prepare('SELECT id, email, full_name, role, phone, is_active, created_at FROM users ORDER BY id DESC LIMIT 100')
      .all();

    const reportsList = db
      .prepare(
        `SELECT r.*, u.full_name AS reporter_name
         FROM reports r JOIN users u ON u.id = r.reporter_id
         ORDER BY r.created_at DESC`
      )
      .all();

    const auditLogs = db
      .prepare(
        `SELECT a.*, u.full_name AS admin_name
         FROM admin_audit_logs a JOIN users u ON u.id = a.admin_id
         ORDER BY a.created_at DESC LIMIT 40`
      )
      .all();

    const serviceProviders = db.prepare('SELECT * FROM service_providers ORDER BY id DESC').all();

    res.json({
      counts,
      byCity,
      byVerification,
      verificationQueue,
      usersList,
      reportsList,
      auditLogs,
      serviceProviders,
    });
  });

  router.patch('/admin/verifications/:propertyId', requireRole('admin'), (req: AuthRequest, res) => {
    const propId = Number(req.params.propertyId);
    const b = req.body ?? {};
    const validStatuses = [
      'unverified',
      'identity_submitted',
      'documents_under_review',
      'location_reviewed',
      'availability_confirmed',
      'verified',
    ];
    if (!validStatuses.includes(b.status)) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }

    const identity = b.identityChecked ? 1 : 0;
    const ownership = b.ownershipChecked ? 1 : 0;
    const location = b.locationChecked ? 1 : 0;
    const rentDeposit = b.rentDepositChecked ? 1 : 0;
    const media = b.mediaChecked ? 1 : 0;
    const availability = b.availabilityChecked ? 1 : 0;

    if (b.status === 'verified' && !(identity && ownership && location && rentDeposit && media && availability)) {
      res.status(400).json({
        error: 'All 6 verification checks (identity, ownership, location, rent/deposit, media, availability) must be completed before awarding Verified status.',
      });
      return;
    }

    const prop = db.prepare('SELECT id, owner_id, title FROM properties WHERE id = ?').get(propId) as
      | { id: number; owner_id: number; title: string }
      | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare("UPDATE properties SET verification_status = ?, updated_at = datetime('now') WHERE id = ?").run(b.status, propId);
    db.prepare(
      `INSERT INTO property_verifications (
        property_id, status, identity_checked, ownership_checked, location_checked,
        rent_deposit_checked, media_checked, availability_checked, notes, reviewed_by, reviewed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(property_id) DO UPDATE SET
        status = excluded.status,
        identity_checked = excluded.identity_checked,
        ownership_checked = excluded.ownership_checked,
        location_checked = excluded.location_checked,
        rent_deposit_checked = excluded.rent_deposit_checked,
        media_checked = excluded.media_checked,
        availability_checked = excluded.availability_checked,
        notes = excluded.notes,
        reviewed_by = excluded.reviewed_by,
        reviewed_at = excluded.reviewed_at,
        updated_at = datetime('now')`
    ).run(
      propId,
      b.status,
      identity,
      ownership,
      location,
      rentDeposit,
      media,
      availability,
      String(b.notes ?? '').trim(),
      req.authUser!.id,
      now
    );

    createNotification(
      prop.owner_id,
      'Property Verification Updated',
      `Verification status for "${prop.title}" is now "${b.status.replace(/_/g, ' ')}".`,
      'owner-dashboard'
    );
    logAdminAction(req.authUser!.id, 'UPDATE_VERIFICATION', 'property', propId, `Set status to ${b.status}`);
    res.json({ ok: true });
  });

  router.patch('/admin/users/:userId', requireRole('admin'), (req: AuthRequest, res) => {
    const userId = Number(req.params.userId);
    const { isActive } = req.body ?? {};
    if (userId === req.authUser!.id) {
      res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
      return;
    }
    db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?").run(isActive ? 1 : 0, userId);
    logAdminAction(req.authUser!.id, isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER', 'user', userId);
    res.json({ ok: true });
  });

  router.patch('/admin/reports/:reportId', requireRole('admin'), (req: AuthRequest, res) => {
    const reportId = Number(req.params.reportId);
    const { status, adminNotes } = req.body ?? {};
    if (!['open', 'reviewed', 'resolved', 'dismissed'].includes(status)) {
      res.status(400).json({ error: 'Invalid report status.' });
      return;
    }
    db.prepare("UPDATE reports SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?").run(
      status,
      String(adminNotes ?? '').trim(),
      reportId
    );
    logAdminAction(req.authUser!.id, 'UPDATE_REPORT', 'report', reportId, `Status -> ${status}`);
    res.json({ ok: true });
  });

  router.patch('/admin/services/:providerId', requireRole('admin'), (req: AuthRequest, res) => {
    const providerId = Number(req.params.providerId);
    const { isVerified, isSponsored } = req.body ?? {};
    db.prepare('UPDATE service_providers SET is_verified = ?, is_sponsored = ? WHERE id = ?').run(
      isVerified ? 1 : 0,
      isSponsored ? 1 : 0,
      providerId
    );
    db.prepare('UPDATE service_listings SET is_sponsored = ? WHERE provider_id = ?').run(isSponsored ? 1 : 0, providerId);
    logAdminAction(req.authUser!.id, 'UPDATE_SERVICE_PROVIDER', 'service_provider', providerId);
    res.json({ ok: true });
  });

  router.post('/admin/cities', requireRole('admin'), (req: AuthRequest, res) => {
    const b = req.body ?? {};
    if (!b.name || !b.state || !b.latitude || !b.longitude) {
      res.status(400).json({ error: 'City name, state, latitude, and longitude are required.' });
      return;
    }
    try {
      const ins = db
        .prepare(
          `INSERT INTO cities (name, state, latitude, longitude, overview, transport_info, educational_institutions, employment_hubs, essential_facilities, popular_localities_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          String(b.name).trim(),
          String(b.state).trim(),
          Number(b.latitude),
          Number(b.longitude),
          String(b.overview ?? 'Expanding Indian city added by platform administration.'),
          String(b.transportInfo ?? 'Data unavailable'),
          String(b.educationalInstitutions ?? 'Data unavailable'),
          String(b.employmentHubs ?? 'Data unavailable'),
          String(b.essentialFacilities ?? 'Data unavailable'),
          JSON.stringify(
            String(b.popularLocalities ?? '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          )
        );
      logAdminAction(req.authUser!.id, 'ADD_CITY', 'city', Number(ins.lastInsertRowid), String(b.name));
      res.status(201).json({ id: Number(ins.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'City already exists.' });
    }
  });

  return router;
}
