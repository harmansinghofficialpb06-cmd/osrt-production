/**
 * OSRT site server: static files + SQLite (leads, gallery) + session admin auth.
 * Run: npm start  →  http://localhost:3000
 */
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const Database = require('better-sqlite3');
const compression = require('compression');
const helmet = require('helmet');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const CLIENTS_UPLOAD_DIR = path.join(UPLOAD_DIR, 'clients');

const CLIENT_LOGO_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/svg+xml',
  'image/webp',
]);
const CLIENT_LOGO_EXTS = new Set(['.png', '.jpg', '.jpeg', '.svg', '.webp']);

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(CLIENTS_UPLOAD_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'site.db');

/** Remove WAL sidecars (often break on iCloud / cloud-synced folders, or after a crash). */
function removeSqliteSidecars(dbPath) {
  try {
    fs.unlinkSync(dbPath + '-wal');
  } catch (_) {}
  try {
    fs.unlinkSync(dbPath + '-shm');
  } catch (_) {}
}

/**
 * Open SQLite with journal_mode DELETE (more reliable than WAL on Desktop/Downloads sync).
 * If the DB is corrupt or I/O fails, delete it once and recreate.
 */
function openSiteDb() {
  removeSqliteSidecars(DB_PATH);
  const tryOpen = () => {
    const database = new Database(DB_PATH);
    database.pragma('journal_mode = DELETE');
    database.pragma('synchronous = NORMAL');
    return database;
  };
  try {
    return tryOpen();
  } catch (e) {
    console.warn('SQLite: resetting database files after error:', e.code || e.message);
    try {
      fs.unlinkSync(DB_PATH);
    } catch (_) {}
    removeSqliteSidecars(DB_PATH);
    return tryOpen();
  }
}

const DEFAULT_GALLERY = [
  { src: 'https://images.unsplash.com/photo-1616432043562-3671ea2e5242?auto=format&fit=crop&w=800&q=80', alt: 'Truck Transportation' },
  { src: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=800&q=80', alt: 'Heavy Crane Operations' },
  { src: 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?auto=format&fit=crop&w=800&q=80', alt: 'Cargo Ship Logistics' },
  { src: 'https://images.unsplash.com/photo-1586528116311-ad8ed7fc51f7?auto=format&fit=crop&w=800&q=80', alt: 'Warehouse Management' },
  { src: 'https://images.unsplash.com/photo-1541888053-9111cbbcb733?auto=format&fit=crop&w=800&q=80', alt: 'Construction Supply Chain' },
  { src: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=800&q=80', alt: 'Global Shipping Operations' },
];

const DEFAULT_AWARDS = [
  {
    title: 'Safety Excellence',
    year: '2025',
    description: 'Recognized for strict safety standards and incident-free transport operations.',
    image_src: '/truck-hero.png',
  },
  {
    title: 'On-Time Delivery',
    year: '2024',
    description: 'Awarded for consistent on-time shipments across nationwide logistics routes.',
    image_src: '/ship.jpg',
  },
  {
    title: 'ODC Logistics Leader',
    year: '2023',
    description: 'Honored for excellence in managing over-dimensional cargo with precision.',
    image_src: '/s-truck-1.png',
  },
];

/** Dev-only fallback for password "password123" — set ADMIN_PASSWORD_HASH in production */
const DEV_ADMIN_HASH =
  process.env.ADMIN_PASSWORD_HASH ||
  (process.env.NODE_ENV !== 'production'
    ? '$2b$10$.lmuWuzG12jYHrOuauRFIOUEWQM9jyBt8A0xwPG8gY1jzKM9UWPtu'
    : '');

const db = openSiteDb();

db.exec(`
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  company TEXT,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gallery_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sort_order REAL NOT NULL,
  src TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT 'Gallery image',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gallery_sort ON gallery_items(sort_order);

CREATE TABLE IF NOT EXISTS award_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sort_order REAL NOT NULL,
  title TEXT NOT NULL,
  year TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image_src TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_awards_sort ON award_items(sort_order);

CREATE TABLE IF NOT EXISTS client_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sort_order REAL NOT NULL,
  name TEXT NOT NULL,
  website TEXT NOT NULL DEFAULT '',
  logo_path TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_clients_sort ON client_items(sort_order);
`);

function clientCols() {
  return db.prepare("PRAGMA table_info('client_items')").all();
}

function resolveClientUploadPath(logoPath) {
  if (!logoPath || typeof logoPath !== 'string') return null;
  const normalized = logoPath.replace(/\\/g, '/');
  if (!normalized.startsWith('/uploads/clients/')) return null;
  const abs = path.resolve(ROOT, normalized.slice(1));
  const clientsRoot = path.resolve(CLIENTS_UPLOAD_DIR);
  if (!abs.startsWith(clientsRoot + path.sep) && abs !== clientsRoot) return null;
  return abs;
}

function deleteClientLogoFile(logoPath) {
  const fp = resolveClientUploadPath(logoPath);
  if (!fp) return;
  try {
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  } catch (_e) {
    /* ignore missing file */
  }
}

function isAllowedClientLogo(file) {
  if (!file) return false;
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  return CLIENT_LOGO_EXTS.has(ext) || CLIENT_LOGO_MIMES.has(mime);
}

async function optimizeClientLogo(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.svg') return;

  const tmpPath = `${filePath}.opt`;
  let pipeline = sharp(filePath);
  const meta = await pipeline.metadata();
  if (meta.width && meta.width > 1000) {
    pipeline = pipeline.resize({ width: 1000, withoutEnlargement: true });
  }

  if (ext === '.png') {
    await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(tmpPath);
  } else if (ext === '.webp') {
    await pipeline.webp({ quality: 82 }).toFile(tmpPath);
  } else {
    await pipeline.jpeg({ quality: 85, mozjpeg: true }).toFile(tmpPath);
  }

  fs.renameSync(tmpPath, filePath);
}

// Non-destructive migration: logo_url → logo_path (local paths preserved)
(function migrateClientLogoColumn() {
  const cols = clientCols();
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('logo_path')) {
    db.exec("ALTER TABLE client_items ADD COLUMN logo_path TEXT NOT NULL DEFAULT ''");
  }
  if (!names.has('created_at')) {
    db.exec("ALTER TABLE client_items ADD COLUMN created_at TEXT NOT NULL DEFAULT ''");
    db.prepare(
      "UPDATE client_items SET created_at = ? WHERE created_at = '' OR created_at IS NULL"
    ).run(new Date().toISOString());
  }
  if (names.has('logo_url')) {
    const rows = db.prepare('SELECT id, logo_url FROM client_items').all();
    const upd = db.prepare(
      "UPDATE client_items SET logo_path = ? WHERE id = ? AND (logo_path IS NULL OR logo_path = '')"
    );
    for (const row of rows) {
      const legacy = String(row.logo_url || '').trim();
      if (!legacy) continue;
      if (legacy.startsWith('/uploads/')) {
        upd.run(legacy, row.id);
        continue;
      }
      if (legacy.startsWith('http://') || legacy.startsWith('https://')) {
        /* External URLs are no longer used; re-upload via admin. */
        continue;
      }
      if (legacy.startsWith('/')) {
        upd.run(legacy, row.id);
      }
    }
    try {
      db.exec('ALTER TABLE client_items DROP COLUMN logo_url');
    } catch (e) {
      console.warn('SQLite: could not drop logo_url column:', e.message || e);
    }
  }
})();

// Non-destructive migration for existing databases
(function ensureAwardDescriptionColumn() {
  const cols = db.prepare("PRAGMA table_info('award_items')").all();
  const hasDescription = cols.some((c) => c && c.name === 'description');
  if (!hasDescription) {
    db.exec("ALTER TABLE award_items ADD COLUMN description TEXT NOT NULL DEFAULT ''");
  }
})();

(function seedGalleryIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS c FROM gallery_items').get();
  if (row.c > 0) return;
  const ins = db.prepare(
    'INSERT INTO gallery_items (sort_order, src, alt, created_at) VALUES (?, ?, ?, ?)'
  );
  const now = new Date().toISOString();
  let order = 100;
  const tx = db.transaction(() => {
    for (const g of DEFAULT_GALLERY) {
      ins.run(order++, g.src, g.alt, now);
    }
  });
  tx();
})();

(function seedAwardsIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS c FROM award_items').get();
  if (row.c > 0) return;
  const ins = db.prepare(
    'INSERT INTO award_items (sort_order, title, year, description, image_src, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const now = new Date().toISOString();
  let order = 100;
  const tx = db.transaction(() => {
    for (const a of DEFAULT_AWARDS) {
      ins.run(order++, a.title, a.year, a.description || '', a.image_src, now);
    }
  });
  tx();
})();

const app = express();
app.use(helmet({
  contentSecurityPolicy: false,
}));
app.use(compression());
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use(
  session({
    name: 'osrt.sid',
    secret: process.env.SESSION_SECRET || 'set-SESSION_SECRET-in-env-for-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  })
);

function requireAdmin(req, res, next) {
  if (req.session && req.session.admin) return next();
  return res.status(401).json({ error: 'Unauthorized' });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '') || '.jpg';
    cb(null, `g-${Date.now()}-${Math.random().toString(36).slice(2, 9)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image uploads are allowed'));
    }
    cb(null, true);
  },
});

const clientLogoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, CLIENTS_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    cb(null, `client-${Date.now()}${ext}`);
  },
});

const clientLogoUpload = multer({
  storage: clientLogoStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedClientLogo(file)) {
      return cb(
        new Error('Invalid file type. Allowed: PNG, JPG, JPEG, SVG, WEBP (max 5MB).')
      );
    }
    cb(null, true);
  },
});

function handleClientUpload(req, res, next) {
  clientLogoUpload.single('logo')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Logo file is too large. Maximum size is 5MB.' });
    }
    return res.status(400).json({ error: err.message || 'Logo upload failed.' });
  });
}

// --- Public API ---
app.post('/api/leads', (req, res) => {
  const { name, company, email, phone, message } = req.body || {};
  if (!name || !email || !phone || !message) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  const info = db
    .prepare(
      `INSERT INTO leads (created_at, name, company, email, phone, message)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      new Date().toISOString(),
      String(name).trim(),
      company != null ? String(company).trim() : '',
      String(email).trim(),
      String(phone).trim(),
      String(message).trim()
    );
  res.json({ ok: true, id: info.lastInsertRowid });
});

app.get('/api/gallery', (_req, res) => {
  const rows = db
    .prepare('SELECT id, src, alt FROM gallery_items ORDER BY sort_order ASC, id ASC')
    .all();
  res.json(rows);
});

app.get('/api/awards', (_req, res) => {
  const rows = db
    .prepare(
      'SELECT id, title, year, description, image_src AS imageSrc FROM award_items ORDER BY sort_order ASC, id ASC'
    )
    .all();
  res.json(rows);
});

app.get('/api/clients', (_req, res) => {
  const rows = db
    .prepare(
      'SELECT id, name, website, logo_path AS logoPath FROM client_items ORDER BY sort_order ASC, id ASC'
    )
    .all();
  res.json(rows);
});

// --- Auth ---
app.post('/api/auth/login', (req, res) => {
  const username = (req.body && req.body.username) || '';
  const password = (req.body && req.body.password) || '';
  const expectedUser = process.env.ADMIN_USER || 'admin';
  const hash = DEV_ADMIN_HASH;
  if (!hash) {
    console.error('ADMIN_PASSWORD_HASH is required in production.');
    return res.status(500).json({ error: 'Server login is not configured' });
  }
  if (username !== expectedUser || !bcrypt.compareSync(password, hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  req.session.admin = true;
  res.json({ ok: true });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('osrt.sid');
    res.json({ ok: true });
  });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ ok: !!(req.session && req.session.admin) });
});

// --- Admin API ---
app.get('/api/leads', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM leads ORDER BY id DESC').all();
  res.json(rows);
});

app.delete('/api/leads', requireAdmin, (_req, res) => {
  db.prepare('DELETE FROM leads').run();
  res.json({ ok: true });
});

app.post(
  '/api/gallery',
  requireAdmin,
  (req, res, next) => {
    upload.single('image')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message || 'Upload failed' });
      next();
    });
  },
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file' });
    }
    const altRaw = (req.body && req.body.alt) || req.file.originalname || 'Uploaded image';
    const alt = String(altRaw).slice(0, 200);
    const minSort = db.prepare('SELECT MIN(sort_order) AS m FROM gallery_items').get();
    const nextSort = minSort.m != null ? minSort.m - 1 : 99;
    const src = `/uploads/${req.file.filename}`;
    const info = db
      .prepare(
        `INSERT INTO gallery_items (sort_order, src, alt, created_at) VALUES (?, ?, ?, ?)`
      )
      .run(nextSort, src, alt, new Date().toISOString());
    res.json({ ok: true, id: info.lastInsertRowid, src, alt });
  }
);

app.delete('/api/gallery/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const row = db.prepare('SELECT src FROM gallery_items WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  if (row.src.startsWith('/uploads/')) {
    const fp = path.join(UPLOAD_DIR, path.basename(row.src));
    try {
      if (fp.startsWith(UPLOAD_DIR)) fs.unlinkSync(fp);
    } catch (_e) {
      /* ignore missing file */
    }
  }
  db.prepare('DELETE FROM gallery_items WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.post(
  '/api/awards',
  requireAdmin,
  (req, res, next) => {
    upload.single('image')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message || 'Upload failed' });
      next();
    });
  },
  (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No image file' });
    const titleRaw = (req.body && req.body.title) || '';
    const yearRaw = (req.body && req.body.year) || '';
    const descriptionRaw = (req.body && req.body.description) || '';
    const title = String(titleRaw).trim().slice(0, 80);
    const year = String(yearRaw).trim().slice(0, 12);
    const description = String(descriptionRaw).trim().slice(0, 400);
    if (!title) return res.status(400).json({ error: 'Title is required' });

    const minSort = db.prepare('SELECT MIN(sort_order) AS m FROM award_items').get();
    const nextSort = minSort.m != null ? minSort.m - 1 : 99;
    const imageSrc = `/uploads/${req.file.filename}`;
    const info = db
      .prepare(
        'INSERT INTO award_items (sort_order, title, year, description, image_src, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(nextSort, title, year, description, imageSrc, new Date().toISOString());

    res.json({ ok: true, id: info.lastInsertRowid, title, year, description, imageSrc });
  }
);

app.delete('/api/awards/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id' });

  const row = db.prepare('SELECT image_src AS imageSrc FROM award_items WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Not found' });

  if (row.imageSrc && String(row.imageSrc).startsWith('/uploads/')) {
    const fp = path.join(UPLOAD_DIR, path.basename(row.imageSrc));
    try {
      if (fp.startsWith(UPLOAD_DIR)) fs.unlinkSync(fp);
    } catch (_e) {
      /* ignore missing file */
    }
  }
  db.prepare('DELETE FROM award_items WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/clients', requireAdmin, handleClientUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Logo image is required.' });
    }
    if (!isAllowedClientLogo(req.file)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (_e) {
        /* ignore */
      }
      return res
        .status(400)
        .json({ error: 'Invalid file type. Allowed: PNG, JPG, JPEG, SVG, WEBP (max 5MB).' });
    }

    const nameRaw = (req.body && req.body.name) || '';
    const websiteRaw = (req.body && req.body.website) || '';
    const name = String(nameRaw).trim().slice(0, 120);
    const website = String(websiteRaw).trim().slice(0, 220);
    if (!name) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (_e) {
        /* ignore */
      }
      return res.status(400).json({ error: 'Company name is required' });
    }

    try {
      await optimizeClientLogo(req.file.path);
    } catch (optErr) {
      console.warn('Client logo optimization skipped:', optErr.message || optErr);
    }

    const logoPath = `/uploads/clients/${req.file.filename}`;
    const minSort = db.prepare('SELECT MIN(sort_order) AS m FROM client_items').get();
    const nextSort = minSort.m != null ? minSort.m - 1 : 99;
    const info = db
      .prepare(
        'INSERT INTO client_items (sort_order, name, website, logo_path, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(nextSort, name, website, logoPath, new Date().toISOString());
    res.json({ ok: true, id: info.lastInsertRowid, name, website, logoPath });
  } catch (e) {
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (_e) {
        /* ignore */
      }
    }
    console.error(e);
    res.status(500).json({ error: 'Could not save client.' });
  }
});

app.delete('/api/clients/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id' });
  const row = db.prepare('SELECT logo_path AS logoPath FROM client_items WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  deleteClientLogoFile(row.logoPath);
  db.prepare('DELETE FROM client_items WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d' }));

app.use(
  express.static(path.join(ROOT, 'public'), {
    extensions: ['html'],
    index: ['index.html'],
    maxAge: '1d'
  })
);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`OSRT site live at http://localhost:${PORT}`);
  if (process.env.NODE_ENV !== 'production' && !process.env.ADMIN_PASSWORD_HASH) {
    console.log('Using dev admin: user "admin", password "password123" (set ADMIN_PASSWORD_HASH for production).');
  }
});
