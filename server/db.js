// SQLite via sql.js (pure WebAssembly): runs on any Node.js 18+ and on serverless hosts.
import initSqlJs from 'sql.js';
import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = process.env.DB_PATH || (process.env.VERCEL ? '/tmp/jasmine.db' : join(root, 'data', 'jasmine.db'));
mkdirSync(dirname(dbPath), { recursive: true });

const SQL = await initSqlJs({ locateFile: (f) => require.resolve('sql.js/dist/' + f) });
const raw = new SQL.Database(existsSync(dbPath) ? readFileSync(dbPath) : undefined);

let inTx = false;
let saveTimer = null;
function persist() {
  if (inTx) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 50);
}
function saveNow() {
  clearTimeout(saveTimer);
  const tmp = dbPath + '.tmp';
  writeFileSync(tmp, Buffer.from(raw.export()));
  renameSync(tmp, dbPath);
}
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { saveNow(); } finally { process.exit(0); } });

const norm = (params) => params.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));

// Minimal synchronous API: db.exec(sql), db.prepare(sql).get/all/run(...params)
export const db = {
  exec(sql) { raw.exec(sql); persist(); },
  prepare(sql) {
    const query = (params) => {
      const stmt = raw.prepare(sql);
      try {
        stmt.bind(norm(params));
        const rows = [];
        while (stmt.step()) rows.push(stmt.getAsObject());
        return rows;
      } finally { stmt.free(); }
    };
    return {
      all: (...p) => query(p),
      get: (...p) => query(p)[0],
      run: (...p) => {
        raw.run(sql, norm(p));
        const changes = raw.getRowsModified();
        const lastInsertRowid = raw.exec('SELECT last_insert_rowid() AS id')[0]?.values[0][0];
        persist();
        return { changes, lastInsertRowid };
      },
    };
  },
};

db.exec('PRAGMA foreign_keys = ON;');
db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT DEFAULT '',
  description TEXT DEFAULT '',
  price INTEGER NOT NULL,
  compare_price INTEGER DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  sizes TEXT DEFAULT '[]',
  colors TEXT DEFAULT '[]',
  images TEXT DEFAULT '[]',
  badge TEXT DEFAULT '',
  is_new INTEGER DEFAULT 0,
  is_best INTEGER DEFAULT 0,
  rating REAL DEFAULT 4.8,
  reviews INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  notes TEXT DEFAULT '',
  payment_method TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  shipping INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  promo_code TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER,
  name TEXT NOT NULL,
  image TEXT,
  size TEXT DEFAULT '',
  color TEXT DEFAULT '',
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS promo_codes (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('percent','flat')),
  value INTEGER NOT NULL,
  min_total INTEGER DEFAULT 0,
  description TEXT DEFAULT '',
  active INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS subscribers (
  email TEXT PRIMARY KEY,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  message TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
`);

const JSON_FIELDS = ['sizes', 'colors', 'images'];

export function parseProduct(row) {
  if (!row) return null;
  const p = { ...row };
  for (const f of JSON_FIELDS) {
    try { p[f] = JSON.parse(p[f] || '[]'); } catch { p[f] = []; }
  }
  p.is_new = !!p.is_new;
  p.is_best = !!p.is_best;
  p.on_sale = p.compare_price > p.price;
  p.discount_pct = p.on_sale ? Math.round((1 - p.price / p.compare_price) * 100) : 0;
  return p;
}

export function transaction(fn) {
  raw.exec('BEGIN');
  inTx = true;
  try {
    const result = fn();
    raw.exec('COMMIT');
    return result;
  } catch (err) {
    raw.exec('ROLLBACK');
    throw err;
  } finally {
    inTx = false;
    persist();
  }
}

export { saveNow };
