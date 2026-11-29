/* Jasmine C. — shared storefront logic (ES module) */

export const BRAND = {
  name: 'Jasmine C.',
  email: 'hello@jasminec.pk',
  phone: '+92 300 1234567',
  whatsapp: '923001234567',
  freeShip: 5000,
  shipFee: 250,
};

/* ---------- Utilities ---------- */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const rs = (n) => 'Rs. ' + Math.round(Number(n) || 0).toLocaleString('en-PK');
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const qs = (k) => new URLSearchParams(location.search).get(k);

export function img(url, w = 800, h) {
  if (!url) return '';
  if (!url.includes('images.unsplash.com')) return url;
  const base = url.split('?')[0];
  return `${base}?w=${w}${h ? `&h=${h}` : ''}&q=75&auto=format&fit=crop`;
}

export async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    body: opts.body && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

/* ---------- Icons ---------- */
export const icon = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  arrowR: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  arrowL: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg>',
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="6" width="18" height="12" rx="1"/><circle cx="12" cy="12" r="2.5"/></svg>',
  swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
  quote: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 18v-6c0-4 2-6 6-7l1 2c-2 .6-3 2-3 4h3v7H4zm9 0v-6c0-4 2-6 6-7l1 2c-2 .6-3 2-3 4h3v7h-7z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 5 5 9-10"/></svg>',
};

/* ---------- Toast ---------- */
export function toast(msg, { error = false, link } = {}) {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const t = document.createElement('div');
  t.className = 'toast' + (error ? ' err' : '');
  t.innerHTML = `<span>${esc(msg)}</span>${link ? `<a href="${link.href}">${esc(link.text)}</a>` : ''}`;
  box.append(t);
  setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, 3200);
}

/* ---------- Cart ---------- */
export const cart = {
  items: store.get('jc_cart', []),
  save() { store.set('jc_cart', this.items); updateCounts(); renderCart(); },
  key: (i) => `${i.id}|${i.size}|${i.color}`,
  add(p, { size = '', color = '', qty = 1 } = {}) {
    const item = { id: p.id, slug: p.slug, name: p.name, price: p.price, compare_price: p.compare_price, image: p.images?.[0] || p.image, size, color: color || p.colors?.[0] || '', qty, stock: p.stock };
    const found = this.items.find((i) => this.key(i) === this.key(item));
    const current = found ? found.qty : 0;
    if (current + qty > p.stock) { toast(p.stock ? `Only ${p.stock} in stock.` : 'Sorry, this item is sold out.', { error: true }); return false; }
    if (found) found.qty += qty; else this.items.push(item);
    this.save();
    const c = $('#cartCount'); c?.classList.remove('bump'); void c?.offsetWidth; c?.classList.add('bump');
    return true;
  },
  setQty(key, qty) {
    const it = this.items.find((i) => this.key(i) === key);
    if (!it) return;
    if (qty <= 0) this.items = this.items.filter((i) => i !== it);
    else if (qty > it.stock) { toast(`Only ${it.stock} in stock.`, { error: true }); return; }
    else it.qty = qty;
    this.save();
  },
  remove(key) { this.items = this.items.filter((i) => this.key(i) !== key); this.save(); },
  clear() { this.items = []; this.save(); },
  get count() { return this.items.reduce((s, i) => s + i.qty, 0); },
  get subtotal() { return this.items.reduce((s, i) => s + i.price * i.qty, 0); },
  get savings() { return this.items.reduce((s, i) => s + Math.max(0, (i.compare_price || 0) - i.price) * i.qty, 0); },
  async refresh() {
    // Re-sync prices & stock with the server so the cart never shows stale data.
    if (!this.items.length) return;
    try {
      const ids = [...new Set(this.items.map((i) => i.id))].join(',');
      const fresh = await api('/products?ids=' + ids);
      const map = new Map(fresh.map((p) => [p.id, p]));
      this.items = this.items.filter((i) => map.has(i.id) && map.get(i.id).stock > 0).map((i) => {
        const p = map.get(i.id);
        return { ...i, price: p.price, compare_price: p.compare_price, stock: p.stock, qty: Math.min(i.qty, p.stock) };
      });
      this.save();
    } catch { /* offline: keep local copy */ }
  },
};

/* ---------- Wishlist ---------- */
export const wishlist = {
  ids: store.get('jc_wish', []),
  has(id) { return this.ids.includes(id); },
  toggle(id) {
    this.ids = this.has(id) ? this.ids.filter((x) => x !== id) : [...this.ids, id];
    store.set('jc_wish', this.ids);
    updateCounts();
    $$(`[data-wish="${id}"]`).forEach((b) => b.classList.toggle('on', this.has(id)));
    return this.has(id);
  },
};

function updateCounts() {
  const c = $('#cartCount'), w = $('#wishCount');
  if (c) { c.textContent = cart.count; c.classList.toggle('has', cart.count > 0); }
  if (w) { w.textContent = wishlist.ids.length; w.classList.toggle('has', wishlist.ids.length > 0); }
}

/* ---------- Product card ---------- */
export function productCard(p, { showCat = false } = {}) {
  const out = p.stock <= 0;
  const flags = [
    p.on_sale ? `<span class="flag flag--sale">-${p.discount_pct}%</span>` : '',
    out ? '<span class="flag flag--out">Sold out</span>' : (p.badge && p.badge !== 'Sale' ? `<span class="flag">${esc(p.badge)}</span>` : ''),
  ].join('');
  return `
  <article class="p-card">
    <div class="p-media">
      <img src="${img(p.images[0], 600, 750)}" alt="${esc(p.name)}" loading="lazy" width="600" height="750">
      <a href="/product?slug=${encodeURIComponent(p.slug)}" aria-label="${esc(p.name)}"></a>
      <div class="p-flags">${flags}</div>
      ${out ? '' : `<button class="p-add" data-quick="${p.slug}" aria-label="Quick add ${esc(p.name)}">+</button>`}
      <button class="p-wish ${wishlist.has(p.id) ? 'on' : ''}" data-wish="${p.id}" aria-label="Save to wishlist">${icon.heart}</button>
    </div>
    <div class="p-info">
      ${showCat ? `<div class="p-cat">${esc(p.subcategory || p.category)}</div>` : ''}
      <h3 class="p-name"><a href="/product?slug=${encodeURIComponent(p.slug)}">${esc(p.name)}</a></h3>
      ${priceHtml(p)}
      <div class="stock ${p.stock > 0 && p.stock <= 5 ? 'low' : ''}">${out ? 'Out of stock' : `${p.stock} left in stock`}</div>
    </div>
  </article>`;
}

export function priceHtml(p, cls = '') {
  return `<div class="price ${cls}"><span class="now ${p.on_sale ? 'is-sale' : ''}">${rs(p.price)}</span>${p.on_sale ? `<s>${rs(p.compare_price)}</s>` : ''}</div>`;
}

export const skeletons = (n) => Array.from({ length: n }, () =>
  '<div class="p-card sk-card"><div class="p-media skeleton"></div><div class="skeleton sk-line"></div><div class="skeleton sk-line" style="width:40%"></div></div>').join('');

/* ---------- Layout ---------- */
const NAV = [
  ['/', 'Home'], ['/shop', 'Shop'], ['/shop?new=1', 'New In'], ['/shop?sale=1', 'Sale'], ['/about', 'About Us'], ['/contact', 'Contact'],
];

function isActive(href) {
  const here = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') + location.search;
  if (href === '/') return location.pathname === '/' || location.pathname === '/index.html';
  if (href === '/shop') return location.pathname.startsWith('/shop') && !location.search.match(/new=|sale=/);
  return here === href;
}

function renderHeader() {
  const h = document.createElement('header');
  h.className = 'site-header';
  h.innerHTML = `
    <div class="hdr-left">
      <button class="icon-btn menu-toggle" id="menuOpen" aria-label="Open menu">${icon.menu}</button>
      <a href="/" class="logo" aria-label="Jasmine C. home">Jasmine C.</a>
      <nav class="nav" aria-label="Main">
        ${NAV.map(([href, label]) => `<a href="${href}" class="link-u ${isActive(href) ? 'is-active' : ''} ${label === 'Sale' ? 'is-sale' : ''}">${label}</a>`).join('')}
      </nav>
    </div>
    <div class="hdr-right">
      <form class="search" action="/shop" role="search">
        <input name="q" type="search" placeholder="Search dresses, heels, bags…" aria-label="Search products" value="${esc(qs('q') || '')}">
        <button aria-label="Search">${icon.search}</button>
      </form>
      <a href="/wishlist" class="icon-btn" aria-label="Wishlist">${icon.heart}<span class="badge-count" id="wishCount">0</span></a>
      <button class="icon-btn" id="cartOpen" aria-label="Open bag">${icon.bag}<span class="badge-count" id="cartCount">0</span></button>
    </div>`;
  document.body.prepend(h);

  const m = document.createElement('div');
  m.className = 'mobile-nav';
  m.id = 'mobileNav';
  m.innerHTML = `
    <button class="icon-btn close" id="menuClose" aria-label="Close menu">${icon.close}</button>
    <form class="mobile-search" action="/shop"><input name="q" type="search" placeholder="Search products…" aria-label="Search"><button class="icon-btn" aria-label="Search">${icon.search}</button></form>
    ${NAV.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}
    <a href="/wishlist">Wishlist</a><a href="/track">Track Order</a>`;
  document.body.append(m);

  $('#menuOpen').onclick = () => { m.classList.add('open'); document.body.classList.add('no-scroll'); };
  $('#menuClose').onclick = () => { m.classList.remove('open'); document.body.classList.remove('no-scroll'); };

  // Solid header after the hero; hide on scroll down, show on scroll up.
  let last = 0;
  const isHome = document.body.classList.contains('page-home');
  const onScroll = () => {
    const y = scrollY;
    h.classList.toggle('is-solid', !isHome || y > innerHeight * 0.6);
    h.classList.toggle('is-hidden', y > 400 && y > last && !document.body.classList.contains('no-scroll'));
    last = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function renderFooter() {
  const f = document.createElement('footer');
  f.className = 'site-footer';
  f.innerHTML = `
  <div class="wrap">
    <div class="ft-top">
      <img src="${img('https://images.unsplash.com/photo-1558769132-cb1aea458c5e', 300, 250)}" alt="Jasmine C. knitwear on a rail" loading="lazy">
      <div>
        <div class="eyebrow">Let's talk</div>
        <a class="ft-mail" href="mailto:${BRAND.email}">${BRAND.email}</a>
        <div class="mono" style="font-size:12px;color:var(--muted)">${BRAND.phone} · Mon–Sat, 11am–8pm PKT</div>
        <form class="newsletter" id="newsletter">
          <input type="email" name="email" placeholder="Join for 10% off your first order" required aria-label="Email address">
          <button>Subscribe →</button>
        </form>
        <div class="form-msg" id="nlMsg"></div>
      </div>
      <nav class="ft-links" aria-label="Footer">
        <a href="/">Home</a><a href="/shop?new=1">New Arrivals</a><a href="/shop">Categories</a>
        <a href="/shop?best=1">Best Sellers</a><a href="/shop?sale=1">Sale</a><a href="/track">Track Order</a>
        <a href="/about">About Us</a><a href="/contact">Contact Us</a>
      </nav>
    </div>
    <div class="ft-brand">
      <p class="ft-word" aria-hidden="true">Jasmine C.</p>
      <div class="ft-social">
        <a href="https://instagram.com" target="_blank" rel="noopener">Instagram</a>
        <a href="https://facebook.com" target="_blank" rel="noopener">Facebook</a>
        <a href="https://tiktok.com" target="_blank" rel="noopener">TikTok</a>
        <a href="https://wa.me/${BRAND.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>
      </div>
    </div>
    <div class="ft-bottom">
      <span>© ${new Date().getFullYear()} Jasmine C. Pakistan. All rights reserved.</span>
      <div class="pay"><span>Cash on Delivery</span><span>JazzCash</span><span>EasyPaisa</span><span>Bank Transfer</span></div>
    </div>
  </div>`;
  document.body.append(f);

  $('#newsletter').onsubmit = async (e) => {
    e.preventDefault();
    const msg = $('#nlMsg');
    try {
      const r = await api('/subscribe', { method: 'POST', body: { email: e.target.email.value } });
      msg.className = 'form-msg ok'; msg.textContent = r.message; e.target.reset();
    } catch (err) { msg.className = 'form-msg err'; msg.textContent = err.message; }
  };
}

/* ---------- Cart drawer ---------- */
function renderDrawerShell() {
  const o = document.createElement('div');
  o.className = 'overlay'; o.id = 'overlay';
  const d = document.createElement('aside');
  d.className = 'drawer'; d.id = 'cartDrawer'; d.setAttribute('aria-label', 'Shopping bag');
  d.innerHTML = `
    <div class="drawer-head"><h3>Your Bag <span class="mono" id="drawerCount" style="font-size:13px"></span></h3>
      <button class="icon-btn" id="cartClose" aria-label="Close bag">${icon.close}</button></div>
    <div class="drawer-body" id="cartBody"></div>
    <div class="drawer-foot" id="cartFoot"></div>`;
  document.body.append(o, d);
  $('#cartOpen').onclick = openCart;
  $('#cartClose').onclick = closeAll;
  o.onclick = closeAll;
  addEventListener('keydown', (e) => e.key === 'Escape' && closeAll());
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const key = b.dataset.key;
    const it = cart.items.find((i) => cart.key(i) === key);
    if (b.dataset.act === 'inc') cart.setQty(key, it.qty + 1);
    if (b.dataset.act === 'dec') cart.setQty(key, it.qty - 1);
    if (b.dataset.act === 'rm') cart.remove(key);
  });
}

export function lineItemHtml(i, editable = true) {
  const key = esc(cart.key(i));
  return `<div class="line-item">
    <a href="/product?slug=${encodeURIComponent(i.slug)}"><img src="${img(i.image, 160, 200)}" alt="${esc(i.name)}"></a>
    <div>
      <h4>${esc(i.name)}</h4>
      <div class="meta">${[i.size, i.color].filter(Boolean).map(esc).join(' / ')}${editable ? '' : ` · Qty ${i.qty}`}</div>
      ${editable ? `<div class="qty"><button data-act="dec" data-key="${key}" aria-label="Decrease">−</button><span>${i.qty}</span><button data-act="inc" data-key="${key}" aria-label="Increase">+</button></div>` : ''}
    </div>
    <div style="text-align:right;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-end">
      <span class="mono" style="font-size:13px;font-weight:700">${rs(i.price * i.qty)}</span>
      ${editable ? `<button class="remove" data-act="rm" data-key="${key}">Remove</button>` : ''}
    </div>
  </div>`;
}

export function shipMeterHtml(amount) {
  const left = BRAND.freeShip - amount;
  const pct = Math.min(100, (amount / BRAND.freeShip) * 100);
  return `<div class="ship-meter">${left > 0 ? `You're <b>${rs(left)}</b> away from FREE delivery` : '🎉 You\'ve unlocked FREE delivery across Pakistan'}
    <div class="bar"><i style="width:${pct}%"></i></div></div>`;
}

function renderCart() {
  const body = $('#cartBody'), foot = $('#cartFoot');
  if (!body) return;
  $('#drawerCount').textContent = cart.count ? `(${cart.count})` : '';
  if (!cart.items.length) {
    body.innerHTML = `<div class="empty"><div class="display">Your bag is empty</div><p>Find something you'll love wearing.</p>
      <a href="/shop" class="btn"><span>Start shopping</span><i>›</i></a></div>`;
    foot.innerHTML = '';
    return;
  }
  body.innerHTML = cart.items.map((i) => lineItemHtml(i)).join('');
  const sub = cart.subtotal;
  foot.innerHTML = `${shipMeterHtml(sub)}
    ${cart.savings ? `<div class="sum-row"><span>You save</span><span class="disc">− ${rs(cart.savings)}</span></div>` : ''}
    <div class="sum-row total"><span>Subtotal</span><span>${rs(sub)}</span></div>
    <p class="muted" style="font-size:12px;margin:6px 0 14px">Delivery & promo codes calculated at checkout.</p>
    <a href="/checkout" class="btn btn--block"><span>Checkout</span><i>›</i></a>`;
}

export function openCart() {
  renderCart();
  $('#cartDrawer').classList.add('open'); $('#overlay').classList.add('open'); document.body.classList.add('no-scroll');
}
function closeAll() {
  $$('.drawer.open, .overlay.open, .modal.open, .filters.open').forEach((el) => el.classList.remove('open'));
  document.body.classList.remove('no-scroll');
}
export { closeAll };

/* ---------- Quick view ---------- */
function renderModalShell() {
  const m = document.createElement('div');
  m.className = 'modal'; m.id = 'quickView'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
  m.innerHTML = '<div class="modal-box" id="qvBox"></div>';
  m.onclick = (e) => { if (e.target === m) closeAll(); };
  document.body.append(m);
}

export function optionPicker(p, state) {
  const sizes = p.sizes.length > 1 || (p.sizes[0] && p.sizes[0] !== 'One Size');
  return `
    ${sizes ? `<div class="opt-label"><span>Size${state.size ? ': ' + esc(state.size) : ''}</span>${p.category === 'shoes' ? '<span>EU sizing</span>' : '<a href="/contact#size-guide" class="link-u" style="background-size:100% 1px">Size guide</a>'}</div>
      <div class="opts" data-group="size">${p.sizes.map((s) => `<button class="opt ${state.size === s ? 'active' : ''}" data-val="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
    ${p.colors.length ? `<div class="opt-label"><span>Colour: ${esc(state.color)}</span></div>
      <div class="opts" data-group="color">${p.colors.map((c) => `<button class="opt ${state.color === c ? 'active' : ''}" data-val="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}`;
}

export function bindOptions(root, p, state, rerender) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.opts .opt');
    if (!b) return;
    state[b.parentElement.dataset.group] = b.dataset.val;
    rerender();
  });
  if (p.sizes.length === 1) state.size = p.sizes[0];
  if (!state.color) state.color = p.colors[0] || '';
}

export function requireSize(root, p, state) {
  if (p.sizes.length && !state.size) {
    $$('[data-group="size"] .opt', root).forEach((o) => { o.classList.remove('shake'); void o.offsetWidth; o.classList.add('shake'); });
    toast('Please select a size.', { error: true });
    return false;
  }
  return true;
}

export async function quickView(slug) {
  const box = $('#qvBox');
  const modal = $('#quickView');
  box.innerHTML = '<div style="padding:80px;grid-column:1/-1;text-align:center" class="mono">Loading…</div>';
  modal.classList.add('open'); $('#overlay').classList.add('open'); document.body.classList.add('no-scroll');
  try {
    const { product: p } = await api('/products/' + encodeURIComponent(slug));
    const state = { size: '', color: '' };
    const draw = () => {
      box.innerHTML = `
        <button class="modal-close" aria-label="Close">${icon.close}</button>
        <img src="${img(p.images[0], 700, 875)}" alt="${esc(p.name)}">
        <div class="modal-body">
          <div class="eyebrow">${esc(p.subcategory || p.category)}</div>
          <h2 class="display h-md" style="margin:8px 0 12px">${esc(p.name)}</h2>
          ${priceHtml(p, 'pdp-price')}
          <div class="stock ${p.stock <= 5 ? 'low' : ''}">${p.stock} left in stock</div>
          ${optionPicker(p, state)}
          <div class="pdp-actions"><button class="btn btn--block" id="qvAdd"><span>Add to bag — ${rs(p.price)}</span><i>›</i></button></div>
          <a href="/product?slug=${encodeURIComponent(p.slug)}" class="link-u mono" style="display:inline-block;margin-top:16px;font-size:12px;background-size:100% 1px">View full details</a>
        </div>`;
      $('.modal-close', box).onclick = closeAll;
      $('#qvAdd').onclick = () => {
        if (!requireSize(box, p, state)) return;
        if (cart.add(p, state)) { closeAll(); toast(`${p.name} added to bag`, { link: { href: '#', text: 'View bag' } }); bindToastCart(); }
      };
    };
    bindOptions(box, p, state, draw);
    draw();
  } catch (e) {
    closeAll(); toast(e.message, { error: true });
  }
}

function bindToastCart() {
  const a = $$('.toast a').pop();
  if (a) a.onclick = (e) => { e.preventDefault(); openCart(); };
}
export { bindToastCart };

/* ---------- Global delegation ---------- */
function bindGlobal() {
  document.addEventListener('click', (e) => {
    const q = e.target.closest('[data-quick]');
    if (q) { e.preventDefault(); quickView(q.dataset.quick); return; }
    const w = e.target.closest('[data-wish]');
    if (w) {
      e.preventDefault();
      const on = wishlist.toggle(Number(w.dataset.wish));
      toast(on ? 'Saved to wishlist' : 'Removed from wishlist', on ? { link: { href: '/wishlist', text: 'View' } } : {});
    }
  });
}

/* ---------- Scroll reveal ---------- */
export function reveal(root = document) {
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal, .reveal-stagger', root).forEach((el) => io.observe(el));
}

/* ---------- Boot ---------- */
renderHeader();
renderFooter();
renderDrawerShell();
renderModalShell();
bindGlobal();
updateCounts();
cart.refresh();
reveal();
