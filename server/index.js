import express from 'express';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { db, parseProduct, transaction } from './db.js';
import { seed } from './seed.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || 'jasmine-admin';

export const SHIPPING = { flat: 250, freeOver: 5000 };
const IMG = (id) => `https://images.unsplash.com/photo-${id}`;
const CATEGORIES = [
  { slug: 'eastern', name: 'Eastern Wear', image: IMG('1605763240000-7e93b172d754') },
  { slug: 'formals', name: 'Formals & Bridal', image: IMG('1617627143750-d86bc21e42bb') },
  { slug: 'western', name: 'Western Wear', image: IMG('1572804013309-59a88b7e92f1') },
  { slug: 'winter', name: 'Winter Edit', image: IMG('1554412933-514a83d2f3c8') },
  { slug: 'shoes', name: 'Shoes', image: IMG('1543163521-1bf539c55dd2') },
  { slug: 'bags', name: 'Bags', image: IMG('1584917865442-de89df76afd3') },
  { slug: 'jewellery', name: 'Jewellery', image: IMG('1515562141207-7a88fb7ce338') },
  { slug: 'accessories', name: 'Accessories', image: IMG('1511499767150-a48a237f0083') },
];
const ORDER_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
const PAYMENT_METHODS = ['Cash on Delivery', 'Bank Transfer', 'JazzCash', 'EasyPaisa'];
const CITIES = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta',
  'Sialkot', 'Gujranwala', 'Hyderabad', 'Abbottabad', 'Bahawalpur', 'Sargodha', 'Sukkur', 'Other'];

seed();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));

const asyncRoute = (fn) => (req, res, next) => { try { fn(req, res, next); } catch (e) { next(e); } };
const httpError = (status, message) => Object.assign(new Error(message), { status });
const clean = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const isPkPhone = (v) => /^(\+92|0092|0)?3\d{9}$/.test(v.replace(/[\s-]/g, ''));

/* ---------- Public API ---------- */

app.get('/api/config', (req, res) => {
  res.json({ shipping: SHIPPING, categories: CATEGORIES, paymentMethods: PAYMENT_METHODS, cities: CITIES });
});

app.get('/api/categories', asyncRoute((req, res) => {
  const rows = db.prepare('SELECT category, COUNT(*) AS count FROM products GROUP BY category').all();
  const map = Object.fromEntries(rows.map((r) => [r.category, r.count]));
  res.json(CATEGORIES.map((c) => ({ ...c, count: map[c.slug] || 0 })));
}));

app.get('/api/products', asyncRoute((req, res) => {
  const { category, q, sort, sale, new: isNew, best, min, max, ids, limit, size } = req.query;
  const where = [];
  const params = [];
  if (category && category !== 'all') { where.push('category = ?'); params.push(category); }
  if (q) {
    where.push('(name LIKE ? OR description LIKE ? OR subcategory LIKE ? OR category LIKE ?)');
    const like = `%${clean(q, 80)}%`;
    params.push(like, like, like, like);
  }
  if (sale === '1') where.push('compare_price > price');
  if (isNew === '1') where.push('is_new = 1');
  if (best === '1') where.push('is_best = 1');
  if (min) { where.push('price >= ?'); params.push(Number(min) || 0); }
  if (max) { where.push('price <= ?'); params.push(Number(max) || 1e9); }
  if (size) { where.push('sizes LIKE ?'); params.push(`%"${clean(size, 10)}"%`); }
  if (ids) {
    const list = String(ids).split(',').map(Number).filter(Boolean).slice(0, 100);
    if (!list.length) return res.json([]);
    where.push(`id IN (${list.map(() => '?').join(',')})`);
    params.push(...list);
  }
  const orderBy = {
    'price-asc': 'price ASC',
    'price-desc': 'price DESC',
    newest: 'is_new DESC, id DESC',
    discount: '(CASE WHEN compare_price > price THEN 1.0 - price * 1.0 / compare_price ELSE 0 END) DESC',
    popular: 'is_best DESC, reviews DESC',
  }[sort] || 'is_best DESC, id ASC';
  const lim = Math.min(Number(limit) || 200, 200);
  const sql = `SELECT * FROM products ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${orderBy} LIMIT ${lim}`;
  res.json(db.prepare(sql).all(...params).map(parseProduct));
}));

app.get('/api/products/:slug', asyncRoute((req, res) => {
  const p = parseProduct(db.prepare('SELECT * FROM products WHERE slug = ? OR id = ?').get(req.params.slug, Number(req.params.slug) || -1));
  if (!p) throw httpError(404, 'Product not found');
  const related = db.prepare('SELECT * FROM products WHERE category = ? AND id != ? ORDER BY is_best DESC LIMIT 4')
    .all(p.category, p.id).map(parseProduct);
  res.json({ product: p, related });
}));

function findPromo(code, subtotal) {
  if (!code) return { discount: 0, promo: null };
  const promo = db.prepare('SELECT * FROM promo_codes WHERE code = ? AND active = 1').get(clean(code, 30).toUpperCase());
  if (!promo) throw httpError(400, 'This promo code is not valid.');
  if (subtotal < promo.min_total) throw httpError(400, `Add Rs. ${(promo.min_total - subtotal).toLocaleString('en-PK')} more to use ${promo.code}.`);
  const discount = promo.type === 'percent' ? Math.round(subtotal * promo.value / 100) : Math.min(promo.value, subtotal);
  return { discount, promo };
}

const shippingFor = (amount) => (amount >= SHIPPING.freeOver || amount === 0 ? 0 : SHIPPING.flat);

app.post('/api/promo/validate', asyncRoute((req, res) => {
  const subtotal = Math.max(0, Number(req.body.subtotal) || 0);
  const { discount, promo } = findPromo(req.body.code, subtotal);
  res.json({ code: promo.code, description: promo.description, discount, type: promo.type, value: promo.value });
}));

app.post('/api/orders', asyncRoute((req, res) => {
  const b = req.body || {};
  const customer = {
    name: clean(b.name, 80), email: clean(b.email, 120), phone: clean(b.phone, 20),
    city: clean(b.city, 60), address: clean(b.address, 300), notes: clean(b.notes, 500),
    payment_method: clean(b.payment_method, 40),
  };
  if (customer.name.length < 2) throw httpError(400, 'Please enter your full name.');
  if (!isPkPhone(customer.phone)) throw httpError(400, 'Please enter a valid Pakistani mobile number (e.g. 0300 1234567).');
  if (customer.email && !isEmail(customer.email)) throw httpError(400, 'Please enter a valid email address.');
  if (!customer.city) throw httpError(400, 'Please select your city.');
  if (customer.address.length < 8) throw httpError(400, 'Please enter your complete delivery address.');
  if (!PAYMENT_METHODS.includes(customer.payment_method)) throw httpError(400, 'Please choose a payment method.');
  if (!Array.isArray(b.items) || !b.items.length) throw httpError(400, 'Your bag is empty.');

  const order = transaction(() => {
    const getP = db.prepare('SELECT * FROM products WHERE id = ?');
    const lines = b.items.slice(0, 50).map((it) => {
      const p = parseProduct(getP.get(Number(it.id)));
      const qty = Math.max(1, Math.min(20, Math.floor(Number(it.qty) || 1)));
      if (!p) throw httpError(400, 'An item in your bag is no longer available.');
      if (p.stock < qty) throw httpError(409, `Only ${p.stock} left of "${p.name}". Please update your bag.`);
      const size = clean(it.size, 20);
      if (p.sizes.length && !p.sizes.includes(size)) throw httpError(400, `Please choose a size for "${p.name}".`);
      return { p, qty, size, color: clean(it.color, 40) || p.colors[0] || '' };
    });
    const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0);
    const { discount, promo } = findPromo(b.promo_code, subtotal);
    const shipping = shippingFor(subtotal - discount);
    const total = subtotal - discount + shipping;
    const order_no = 'JC-' + Date.now().toString(36).toUpperCase().slice(-5) + randomBytes(2).toString('hex').toUpperCase();

    const info = db.prepare(`INSERT INTO orders (order_no, name, email, phone, city, address, notes, payment_method, subtotal, discount, shipping, total, promo_code)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(order_no, customer.name, customer.email, customer.phone, customer.city,
      customer.address, customer.notes, customer.payment_method, subtotal, discount, shipping, total, promo?.code || '');
    const addItem = db.prepare('INSERT INTO order_items (order_id, product_id, name, image, size, color, price, qty) VALUES (?,?,?,?,?,?,?,?)');
    const dec = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?');
    for (const l of lines) {
      addItem.run(info.lastInsertRowid, l.p.id, l.p.name, l.p.images[0] || '', l.size, l.color, l.p.price, l.qty);
      if (dec.run(l.qty, l.p.id, l.qty).changes !== 1) throw httpError(409, `"${l.p.name}" just sold out.`);
    }
    return { order_no, subtotal, discount, shipping, total };
  });
  res.status(201).json(order);
}));

function loadOrder(order) {
  if (!order) return null;
  order.items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  return order;
}

app.get('/api/orders/track', asyncRoute((req, res) => {
  const orderNo = clean(req.query.order_no, 30).toUpperCase();
  const phone = clean(req.query.phone, 20).replace(/\D/g, '').slice(-10);
  if (!orderNo || phone.length < 10) throw httpError(400, 'Enter your order number and phone number.');
  const order = db.prepare('SELECT * FROM orders WHERE order_no = ?').get(orderNo);
  if (!order || order.phone.replace(/\D/g, '').slice(-10) !== phone) throw httpError(404, 'No order found with those details.');
  const { email, ...safe } = loadOrder(order);
  res.json(safe);
}));

app.post('/api/subscribe', asyncRoute((req, res) => {
  const email = clean(req.body.email, 120).toLowerCase();
  if (!isEmail(email)) throw httpError(400, 'Please enter a valid email.');
  db.prepare('INSERT OR IGNORE INTO subscribers (email) VALUES (?)').run(email);
  res.json({ ok: true, message: 'You are on the list! Use code JASMINE10 for 10% off.' });
}));

app.post('/api/contact', asyncRoute((req, res) => {
  const m = { name: clean(req.body.name, 80), email: clean(req.body.email, 120), phone: clean(req.body.phone, 20),
    subject: clean(req.body.subject, 120), message: clean(req.body.message, 2000) };
  if (m.name.length < 2 || !isEmail(m.email) || m.message.length < 5) throw httpError(400, 'Please fill in your name, a valid email and a message.');
  db.prepare('INSERT INTO messages (name, email, phone, subject, message) VALUES (?,?,?,?,?)')
    .run(m.name, m.email, m.phone, m.subject, m.message);
  res.json({ ok: true, message: 'Thank you! Our team will reply within 24 hours.' });
}));

/* ---------- Admin API ---------- */

const admin = express.Router();
admin.use((req, res, next) => {
  if (req.get('x-admin-key') !== ADMIN_KEY) return res.status(401).json({ error: 'Invalid admin key' });
  next();
});

admin.get('/stats', asyncRoute((req, res) => {
  const o = db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total END),0) AS revenue,
    SUM(status = 'Pending') AS pending FROM orders`).get();
  res.json({
    ...o,
    products: db.prepare('SELECT COUNT(*) AS n FROM products').get().n,
    lowStock: db.prepare('SELECT COUNT(*) AS n FROM products WHERE stock <= 3').get().n,
    subscribers: db.prepare('SELECT COUNT(*) AS n FROM subscribers').get().n,
    messages: db.prepare('SELECT COUNT(*) AS n FROM messages').get().n,
  });
}));

admin.get('/orders', asyncRoute((req, res) => {
  res.json(db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 500').all().map(loadOrder));
}));

admin.patch('/orders/:id', asyncRoute((req, res) => {
  const status = clean(req.body.status, 20);
  if (!ORDER_STATUSES.includes(status)) throw httpError(400, 'Invalid status');
  transaction(() => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id));
    if (!order) throw httpError(404, 'Order not found');
    // Return stock when an order is cancelled, take it again if re-opened.
    if ((status === 'Cancelled') !== (order.status === 'Cancelled')) {
      const sign = status === 'Cancelled' ? 1 : -1;
      const items = db.prepare('SELECT product_id, qty FROM order_items WHERE order_id = ?').all(order.id);
      const upd = db.prepare('UPDATE products SET stock = MAX(0, stock + ?) WHERE id = ?');
      items.forEach((i) => upd.run(sign * i.qty, i.product_id));
    }
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, order.id);
  });
  res.json({ ok: true });
}));

const PRODUCT_FIELDS = ['name', 'category', 'subcategory', 'description', 'price', 'compare_price', 'stock', 'sizes', 'colors', 'images', 'badge', 'is_new', 'is_best'];

function productInput(body) {
  const d = {};
  for (const f of PRODUCT_FIELDS) if (body[f] !== undefined) d[f] = body[f];
  if (d.name !== undefined) { d.name = clean(d.name, 120); if (!d.name) throw httpError(400, 'Name is required'); }
  if (d.category !== undefined && !CATEGORIES.some((c) => c.slug === d.category)) throw httpError(400, 'Invalid category');
  for (const n of ['price', 'compare_price', 'stock']) if (d[n] !== undefined) {
    d[n] = Math.max(0, Math.round(Number(d[n]) || 0));
  }
  for (const j of ['sizes', 'colors', 'images']) if (d[j] !== undefined) {
    const arr = Array.isArray(d[j]) ? d[j] : String(d[j]).split(',');
    d[j] = JSON.stringify(arr.map((s) => clean(s, 500)).filter(Boolean));
  }
  for (const b of ['is_new', 'is_best']) if (d[b] !== undefined) d[b] = d[b] ? 1 : 0;
  for (const s of ['subcategory', 'description', 'badge']) if (d[s] !== undefined) d[s] = clean(d[s], 2000);
  return d;
}

admin.post('/products', asyncRoute((req, res) => {
  const d = productInput(req.body);
  if (!d.name || !d.category || !d.price) throw httpError(400, 'Name, category and price are required');
  let slug = d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  if (db.prepare('SELECT 1 FROM products WHERE slug = ?').get(slug)) slug += '-' + randomBytes(2).toString('hex');
  const keys = Object.keys(d);
  const info = db.prepare(`INSERT INTO products (slug, ${keys.join(',')}) VALUES (?, ${keys.map(() => '?').join(',')})`)
    .run(slug, ...keys.map((k) => d[k]));
  res.status(201).json(parseProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid)));
}));

admin.put('/products/:id', asyncRoute((req, res) => {
  const d = productInput(req.body);
  const keys = Object.keys(d);
  if (!keys.length) throw httpError(400, 'Nothing to update');
  const info = db.prepare(`UPDATE products SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`)
    .run(...keys.map((k) => d[k]), Number(req.params.id));
  if (!info.changes) throw httpError(404, 'Product not found');
  res.json(parseProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id))));
}));

admin.delete('/products/:id', asyncRoute((req, res) => {
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) throw httpError(404, 'Product not found');
  res.json({ ok: true });
}));

admin.get('/promos', asyncRoute((req, res) => res.json(db.prepare('SELECT * FROM promo_codes').all())));
admin.post('/promos', asyncRoute((req, res) => {
  const code = clean(req.body.code, 30).toUpperCase().replace(/\s/g, '');
  const type = req.body.type === 'flat' ? 'flat' : 'percent';
  const value = Math.max(1, Math.round(Number(req.body.value) || 0));
  if (!code || (type === 'percent' && value > 90)) throw httpError(400, 'Enter a code and a valid value (max 90%).');
  db.prepare('INSERT OR REPLACE INTO promo_codes (code, type, value, min_total, description, active) VALUES (?,?,?,?,?,?)')
    .run(code, type, value, Math.max(0, Number(req.body.min_total) || 0), clean(req.body.description, 120), req.body.active === false ? 0 : 1);
  res.json({ ok: true });
}));
admin.delete('/promos/:code', asyncRoute((req, res) => {
  db.prepare('DELETE FROM promo_codes WHERE code = ?').run(req.params.code);
  res.json({ ok: true });
}));

admin.get('/messages', asyncRoute((req, res) => res.json(db.prepare('SELECT * FROM messages ORDER BY id DESC').all())));
admin.get('/subscribers', asyncRoute((req, res) => res.json(db.prepare('SELECT * FROM subscribers ORDER BY created_at DESC').all())));

app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* ---------- Static site ---------- */

const pub = join(__dirname, '..', 'public');
app.use(express.static(pub, { extensions: ['html'], maxAge: '1h' }));
app.use((req, res) => res.status(404).sendFile(join(pub, '404.html')));

app.use((err, req, res, next) => {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : err.message });
});

export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, () => console.log(`Jasmine C. is running → open http://localhost:${PORT} in your browser`));
}
