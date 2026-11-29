import { $, $$, api, esc, icon, productCard, skeletons, rs, closeAll } from '../app.js';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', '36', '37', '38', '39', '40', '41'];
const PRESETS = [['Under Rs. 3,000', '', 3000], ['Rs. 3,000 – 7,000', 3000, 7000], ['Rs. 7,000 – 15,000', 7000, 15000], ['Above Rs. 15,000', 15000, '']];
const KEYS = ['category', 'q', 'sort', 'sale', 'new', 'best', 'min', 'max', 'size'];

let cats = [];
const state = Object.fromEntries(KEYS.map((k) => [k, new URLSearchParams(location.search).get(k) || '']));

function syncUrl() {
  const p = new URLSearchParams();
  KEYS.forEach((k) => state[k] && p.set(k, state[k]));
  history.replaceState(null, '', '/shop' + (p.toString() ? '?' + p : ''));
}

function renderFilters() {
  $('#fCats').innerHTML = [{ slug: '', name: 'All products', count: cats.reduce((s, c) => s + c.count, 0) }, ...cats]
    .map((c) => `<button data-cat="${c.slug}" class="${state.category === c.slug ? 'active' : ''}">${esc(c.name)}<span>${c.count}</span></button>`).join('');
  $('#fSizes').innerHTML = SIZES.map((s) => `<button class="opt ${state.size === s ? 'active' : ''}" data-size="${s}">${s}</button>`).join('');
  $('#fPresets').innerHTML = PRESETS.map(([l, mn, mx]) => `<button data-min="${mn}" data-max="${mx}" class="${String(state.min) === String(mn) && String(state.max) === String(mx) ? 'active' : ''}">${l}</button>`).join('');
  $('#fSale').checked = state.sale === '1';
  $('#fNew').checked = state.new === '1';
  $('#fBest').checked = state.best === '1';
  $('#fMin').value = state.min;
  $('#fMax').value = state.max;
  $('#sort').value = state.sort;
}

function renderHeading() {
  const cat = cats.find((c) => c.slug === state.category);
  let title = cat ? cat.name : 'Shop all', sub = 'Every piece, every category. Prices in PKR with free delivery over Rs. 5,000.';
  if (state.sale === '1') { title = cat ? `${cat.name} sale` : 'Winter sale'; sub = 'Up to 50% off — plus an extra 20% with code WINTER20 on orders above Rs. 10,000.'; }
  else if (state.new === '1') { title = 'New arrivals'; sub = 'Fresh drops every Friday. Be the first to wear them.'; }
  else if (state.best === '1') { title = 'Best sellers'; sub = 'The pieces our customers keep coming back for.'; }
  if (state.q) { title = `“${state.q}”`; sub = 'Search results'; }
  $('#shopTitle').textContent = title;
  $('#shopSub').textContent = sub;
  document.title = `${title.replace(/[“”]/g, '')} — Jasmine C.`;

  const chips = [];
  if (state.q) chips.push(['q', `Search: ${state.q}`]);
  if (cat) chips.push(['category', cat.name]);
  if (state.size) chips.push(['size', `Size ${state.size}`]);
  if (state.min || state.max) chips.push(['price', `${state.min ? rs(state.min) : 'Rs. 0'} – ${state.max ? rs(state.max) : 'any'}`]);
  $('#activeFilters').innerHTML = chips.map(([k, l]) => `<button data-clear="${k}">${esc(l)}</button>`).join('');
}

let reqId = 0;
async function load() {
  syncUrl();
  renderFilters();
  renderHeading();
  const id = ++reqId;
  const results = $('#results');
  results.innerHTML = skeletons(6);
  const p = new URLSearchParams();
  KEYS.forEach((k) => state[k] && p.set(k, state[k]));
  try {
    const items = await api('/products?' + p);
    if (id !== reqId) return;
    $('#resultCount').textContent = `${items.length} ${items.length === 1 ? 'product' : 'products'}`;
    results.innerHTML = items.length
      ? items.map((x) => productCard(x, { showCat: true })).join('')
      : `<div class="empty" style="grid-column:1/-1"><div class="display">Nothing found</div><p>Try a different search or clear your filters.</p><button class="btn" id="emptyReset"><span>Clear filters</span><i>›</i></button></div>`;
    $('#emptyReset')?.addEventListener('click', reset);
  } catch (e) {
    results.innerHTML = `<p class="form-msg err">${esc(e.message)}</p>`;
  }
}

function reset() { KEYS.forEach((k) => (state[k] = '')); load(); }

function bind() {
  $('#filtersClose').innerHTML = icon.close;
  $('#filters').addEventListener('click', (e) => {
    const c = e.target.closest('[data-cat]');
    if (c) { state.category = c.dataset.cat; load(); }
    const s = e.target.closest('[data-size]');
    if (s) { state.size = state.size === s.dataset.size ? '' : s.dataset.size; load(); }
    const pr = e.target.closest('[data-min]');
    if (pr) { state.min = pr.dataset.min; state.max = pr.dataset.max; load(); }
  });
  [['#fSale', 'sale'], ['#fNew', 'new'], ['#fBest', 'best']].forEach(([sel, k]) => {
    $(sel).onchange = (e) => { state[k] = e.target.checked ? '1' : ''; load(); };
  });
  let t;
  ['#fMin', '#fMax'].forEach((sel) => $(sel).addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => { state.min = $('#fMin').value; state.max = $('#fMax').value; load(); }, 500);
  }));
  $('#sort').onchange = (e) => { state.sort = e.target.value; load(); };
  $('#fReset').onclick = reset;
  $('#activeFilters').onclick = (e) => {
    const b = e.target.closest('[data-clear]');
    if (!b) return;
    if (b.dataset.clear === 'price') { state.min = ''; state.max = ''; } else state[b.dataset.clear] = '';
    $$('.site-header input[name=q]').forEach((i) => (i.value = state.q));
    load();
  };
  $('#filtersOpen').onclick = () => { $('#filters').classList.add('open'); $('#overlay').classList.add('open'); document.body.classList.add('no-scroll'); };
  $('#filtersClose').onclick = closeAll;
}

(async () => {
  bind();
  try { cats = await api('/categories'); } catch { cats = []; }
  load();
})();
