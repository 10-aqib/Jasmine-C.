import { $, $$, rs, esc, img, toast } from '../app.js';

const STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
const CATS = ['eastern', 'formals', 'western', 'winter', 'shoes', 'bags', 'jewellery', 'accessories'];
let key = sessionStorage.getItem('jc_admin') || '';
const root = $('#adminRoot');

async function call(path, opts = {}) {
  const res = await fetch('/api/admin' + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', 'x-admin-key': key },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { sessionStorage.removeItem('jc_admin'); key = ''; }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const fmtDate = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });

const TABS = {
  async dashboard(el) {
    const [s, orders] = await Promise.all([call('/stats'), call('/orders')]);
    el.innerHTML = `
      <div class="kpis">
        <div class="card"><span>Revenue</span><b>${rs(s.revenue)}</b></div>
        <div class="card"><span>Orders</span><b>${s.orders}</b></div>
        <div class="card"><span>Pending</span><b>${s.pending || 0}</b></div>
        <div class="card"><span>Products</span><b>${s.products}</b></div>
        <div class="card"><span>Low stock (≤3)</span><b>${s.lowStock}</b></div>
        <div class="card"><span>Subscribers</span><b>${s.subscribers}</b></div>
        <div class="card"><span>Messages</span><b>${s.messages}</b></div>
      </div>
      <h3 class="display" style="font-size:24px">Recent orders</h3>
      ${ordersTable(orders.slice(0, 8))}`;
  },
  async orders(el) {
    el.innerHTML = ordersTable(await call('/orders'));
  },
  async products(el) {
    const res = await fetch('/api/products?limit=200');
    const items = await res.json();
    el.innerHTML = `
      <details class="card" style="margin-bottom:20px"><summary class="mono" style="cursor:pointer;font-size:12px;letter-spacing:.14em;text-transform:uppercase">+ Add new product</summary>
        <form id="newProduct" class="form-grid" style="margin-top:16px">
          <div class="field"><label>Name *</label><input name="pname" required></div>
          <div class="field"><label>Category *</label><select name="category">${CATS.map((c) => `<option>${c}</option>`).join('')}</select></div>
          <div class="field"><label>Subcategory</label><input name="subcategory" placeholder="e.g. Pret, Heels"></div>
          <div class="field"><label>Badge</label><input name="badge" placeholder="New, Sale, Limited…"></div>
          <div class="field"><label>Price (Rs.) *</label><input name="price" type="number" min="1" required></div>
          <div class="field"><label>Compare-at price (Rs.)</label><input name="compare_price" type="number" min="0" placeholder="Higher = shows as sale"></div>
          <div class="field"><label>Stock *</label><input name="stock" type="number" min="0" value="10"></div>
          <div class="field"><label>Sizes (comma separated)</label><input name="sizes" value="XS,S,M,L,XL"></div>
          <div class="field"><label>Colours (comma separated)</label><input name="colors"></div>
          <div class="field"><label>Image URL(s) *</label><input name="images" placeholder="https://…" required></div>
          <div class="field full"><label>Description</label><textarea name="description" style="min-height:80px"></textarea></div>
          <label class="mono" style="font-size:12px"><input type="checkbox" name="is_new" checked> New arrival</label>
          <label class="mono" style="font-size:12px"><input type="checkbox" name="is_best"> Best seller</label>
          <div class="full"><button class="btn"><span>Create product</span><i>›</i></button></div>
        </form>
      </details>
      <div class="table-wrap"><table class="tbl"><thead><tr><th></th><th>Product</th><th>Category</th><th>Price</th><th>Compare-at</th><th>Stock</th><th>Flags</th><th></th></tr></thead><tbody>
      ${items.map((p) => `<tr data-id="${p.id}">
        <td><img src="${img(p.images[0], 90, 110)}" alt=""></td>
        <td><a href="/product?slug=${p.slug}" target="_blank" style="text-decoration:underline">${esc(p.name)}</a><div class="muted" style="font-size:11px">${esc(p.subcategory)}</div></td>
        <td>${p.category}</td>
        <td><input type="number" name="price" value="${p.price}" min="1"></td>
        <td><input type="number" name="compare_price" value="${p.compare_price || 0}" min="0"></td>
        <td><input type="number" name="stock" value="${p.stock}" min="0" style="width:70px;${p.stock <= 3 ? 'border-color:var(--sale)' : ''}"></td>
        <td class="mono" style="font-size:11px">${p.on_sale ? `<span style="color:var(--sale)">-${p.discount_pct}%</span> ` : ''}${p.is_new ? 'NEW ' : ''}${p.is_best ? 'BEST' : ''}</td>
        <td style="white-space:nowrap"><button class="mini" data-save>Save</button><button class="mini danger" data-del>Delete</button></td>
      </tr>`).join('')}</tbody></table></div>`;

    $('#newProduct').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await call('/products', { method: 'POST', body: {
          name: f.pname.value, category: f.category.value, subcategory: f.subcategory.value, badge: f.badge.value,
          price: f.price.value, compare_price: f.compare_price.value, stock: f.stock.value, sizes: f.sizes.value,
          colors: f.colors.value, images: f.images.value, description: f.description.value, is_new: f.is_new.checked, is_best: f.is_best.checked,
        } });
        toast('Product created');
        TABS.products(el);
      } catch (err) { toast(err.message, { error: true }); }
    };
    el.querySelector('tbody').onclick = async (e) => {
      const tr = e.target.closest('tr');
      if (!tr) return;
      try {
        if (e.target.matches('[data-save]')) {
          const v = (n) => tr.querySelector(`[name=${n}]`).value;
          await call('/products/' + tr.dataset.id, { method: 'PUT', body: { price: v('price'), compare_price: v('compare_price'), stock: v('stock') } });
          toast('Product updated');
          TABS.products(el);
        }
        if (e.target.matches('[data-del]') && confirm('Delete this product permanently?')) {
          await call('/products/' + tr.dataset.id, { method: 'DELETE' });
          tr.remove();
          toast('Product deleted');
        }
      } catch (err) { toast(err.message, { error: true }); }
    };
  },
  async promos(el) {
    const promos = await call('/promos');
    el.innerHTML = `
      <form id="promoNew" class="card form-grid" style="margin-bottom:20px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
        <div class="field"><label>Code</label><input name="code" required placeholder="EID25"></div>
        <div class="field"><label>Type</label><select name="type"><option value="percent">Percent %</option><option value="flat">Flat Rs.</option></select></div>
        <div class="field"><label>Value</label><input name="value" type="number" min="1" required></div>
        <div class="field"><label>Min. order (Rs.)</label><input name="min_total" type="number" min="0" value="0"></div>
        <div class="field"><label>Description</label><input name="description" placeholder="25% off for Eid"></div>
        <div style="align-self:end"><button class="btn"><span>Save code</span><i>›</i></button></div>
      </form>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Code</th><th>Discount</th><th>Min. order</th><th>Description</th><th></th></tr></thead><tbody>
      ${promos.map((p) => `<tr><td class="mono"><b>${esc(p.code)}</b></td><td>${p.type === 'percent' ? p.value + '%' : rs(p.value)}</td><td>${rs(p.min_total)}</td><td>${esc(p.description)}</td>
        <td><button class="mini danger" data-del="${esc(p.code)}">Delete</button></td></tr>`).join('')}</tbody></table></div>`;
    $('#promoNew').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await call('/promos', { method: 'POST', body: { code: f.code.value, type: f.type.value, value: f.value.value, min_total: f.min_total.value, description: f.description.value } });
        toast('Promo saved'); TABS.promos(el);
      } catch (err) { toast(err.message, { error: true }); }
    };
    el.querySelector('tbody').onclick = async (e) => {
      const b = e.target.closest('[data-del]');
      if (b && confirm(`Delete ${b.dataset.del}?`)) { await call('/promos/' + encodeURIComponent(b.dataset.del), { method: 'DELETE' }); TABS.promos(el); }
    };
  },
  async messages(el) {
    const msgs = await call('/messages');
    el.innerHTML = msgs.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Date</th><th>From</th><th>Subject</th><th>Message</th></tr></thead><tbody>
      ${msgs.map((m) => `<tr><td style="white-space:nowrap">${fmtDate(m.created_at)}</td><td>${esc(m.name)}<div class="muted" style="font-size:12px"><a href="mailto:${esc(m.email)}">${esc(m.email)}</a><br>${esc(m.phone)}</div></td><td>${esc(m.subject)}</td><td style="max-width:420px">${esc(m.message)}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="muted">No messages yet.</p>';
  },
  async subscribers(el) {
    const subs = await call('/subscribers');
    el.innerHTML = subs.length ? `<div class="table-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Email</th><th>Joined</th></tr></thead><tbody>
      ${subs.map((s) => `<tr><td>${esc(s.email)}</td><td>${fmtDate(s.created_at)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No subscribers yet.</p>';
  },
};

function ordersTable(orders) {
  if (!orders.length) return '<p class="muted">No orders yet.</p>';
  return `<div class="table-wrap"><table class="tbl"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>
    ${orders.map((o) => `<tr>
      <td class="mono"><b>${esc(o.order_no)}</b><div class="muted" style="font-size:11px">${fmtDate(o.created_at)}</div></td>
      <td>${esc(o.name)}<div class="muted" style="font-size:12px"><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a><br>${esc(o.address)}, ${esc(o.city)}${o.notes ? `<br><i>“${esc(o.notes)}”</i>` : ''}</div></td>
      <td style="font-size:12px">${o.items.map((i) => `${i.qty}× ${esc(i.name)}${i.size ? ` (${esc(i.size)})` : ''}`).join('<br>')}</td>
      <td class="mono"><b>${rs(o.total)}</b>${o.discount ? `<div class="muted" style="font-size:11px">−${rs(o.discount)} ${esc(o.promo_code)}</div>` : ''}</td>
      <td style="font-size:12px">${esc(o.payment_method)}</td>
      <td><select data-order="${o.id}" style="width:120px">${STATUSES.map((s) => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
    </tr>`).join('')}</tbody></table></div>`;
}

async function showTab(name) {
  $$('.admin-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  const el = $('#tabBody');
  el.innerHTML = '<p class="mono muted">Loading…</p>';
  try { await TABS[name](el); } catch (e) {
    if (!key) return renderLogin(e.message);
    el.innerHTML = `<p class="form-msg err">${esc(e.message)}</p>`;
  }
}

function renderShell() {
  root.innerHTML = `
    <div class="admin-tabs">${Object.keys(TABS).map((t) => `<button data-tab="${t}">${t}</button>`).join('')}
      <button id="logout" style="margin-left:auto">Sign out</button></div>
    <div id="tabBody"></div>`;
  $('.admin-tabs').onclick = (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) showTab(b.dataset.tab);
  };
  $('#logout').onclick = () => { sessionStorage.removeItem('jc_admin'); key = ''; location.reload(); };
  root.addEventListener('change', async (e) => {
    const s = e.target.closest('[data-order]');
    if (!s) return;
    try { await call('/orders/' + s.dataset.order, { method: 'PATCH', body: { status: s.value } }); toast(`Order marked ${s.value}`); } catch (err) { toast(err.message, { error: true }); }
  });
  showTab('dashboard');
}

function renderLogin(err = '') {
  root.innerHTML = `<form class="card" id="loginForm" style="max-width:420px">
    <div class="field"><label for="akey">Admin key</label><input id="akey" type="password" autocomplete="current-password" required></div>
    <button class="btn" style="margin-top:14px"><span>Sign in</span><i>›</i></button>
    <div class="form-msg err" id="loginMsg">${esc(err)}</div></form>`;
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    key = $('#akey').value;
    try { await call('/stats'); sessionStorage.setItem('jc_admin', key); renderShell(); } catch (er) { $('#loginMsg').textContent = er.message; }
  };
}

if (key) renderShell(); else renderLogin();
