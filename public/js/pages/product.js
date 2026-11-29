import { $, api, img, rs, esc, icon, qs, cart, wishlist, toast, productCard, priceHtml, optionPicker, bindOptions, requireSize, openCart, bindToastCart, BRAND } from '../app.js';

const CAT_NAMES = { eastern: 'Eastern Wear', formals: 'Formals & Bridal', western: 'Western Wear', winter: 'Winter Edit', shoes: 'Shoes', bags: 'Bags', jewellery: 'Jewellery', accessories: 'Accessories' };

const care = (cat) => ({
  shoes: 'Wipe clean with a soft dry cloth. Store in the dust bag provided, away from direct sunlight.',
  bags: 'Keep stuffed when not in use to hold shape. Avoid contact with water, perfumes and oils.',
  jewellery: 'Avoid water, perfume and lotions. Store separately in the pouch provided to prevent scratches.',
  accessories: 'Store in a cool dry place. Clean gently with a soft cloth.',
}[cat] || 'Dry clean recommended for embellished pieces. Otherwise hand wash cold, separately, and dry in shade. Iron on reverse at low heat.');

(async () => {
  const slug = qs('slug');
  const root = $('#pdp');
  if (!slug) { location.href = '/shop'; return; }
  let data;
  try { data = await api('/products/' + encodeURIComponent(slug)); } catch (e) {
    root.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="display">Product not found</div><p>It may have sold out or moved.</p><a href="/shop" class="btn"><span>Back to shop</span><i>›</i></a></div>`;
    return;
  }
  const p = data.product;
  document.title = `${p.name} — Jasmine C.`;
  $('meta[name=description]').content = p.description;
  $('#crumbs').innerHTML = `<a href="/">Home</a> / <a href="/shop">Shop</a> / <a href="/shop?category=${p.category}">${CAT_NAMES[p.category] || p.category}</a> / <span style="color:var(--ink)">${esc(p.name)}</span>`;

  const state = { size: '', color: '', qty: 1 };
  const out = p.stock <= 0;

  const draw = () => {
    root.innerHTML = `
      <div class="pdp-gallery">
        <div class="pdp-main" id="zoom"><img src="${img(p.images[0], 1100, 1375)}" alt="${esc(p.name)}"></div>
      </div>
      <div class="pdp-info">
        <div class="eyebrow">${esc(CAT_NAMES[p.category] || p.category)} · ${esc(p.subcategory)}</div>
        <h1 class="display">${esc(p.name)}</h1>
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          ${priceHtml(p, 'pdp-price')}
          ${p.on_sale ? `<span class="flag flag--sale">Save ${rs(p.compare_price - p.price)} · ${p.discount_pct}% off</span>` : ''}
        </div>
        <div class="pdp-rating"><span class="stars">${'★'.repeat(Math.round(p.rating))}${'☆'.repeat(5 - Math.round(p.rating))}</span>${p.rating} · ${p.reviews} reviews</div>
        <div class="stock-bar">${out ? '<b style="color:var(--sale)">Sold out</b>' : p.stock <= 5 ? `<b style="color:var(--sale)">Hurry — only ${p.stock} left</b>` : `${p.stock} left in stock`}
          <div class="bar"><i style="width:${Math.min(100, (p.stock / 30) * 100)}%"></i></div></div>
        <p class="pdp-desc">${esc(p.description)}</p>
        ${optionPicker(p, state)}
        <div class="pdp-actions">
          <div class="qty"><button id="qMinus" aria-label="Decrease">−</button><span id="qVal">${state.qty}</span><button id="qPlus" aria-label="Increase">+</button></div>
          <button class="btn btn--block" id="addBtn" ${out ? 'disabled' : ''}><span>${out ? 'Sold out' : `Add to bag — ${rs(p.price * state.qty)}`}</span><i>›</i></button>
          <button class="wish-btn ${wishlist.has(p.id) ? 'on' : ''}" data-wish="${p.id}" aria-label="Save to wishlist">${icon.heart}</button>
        </div>
        ${out ? '' : '<button class="btn btn--ghost btn--block" id="buyNow" style="margin-top:10px"><span>Buy it now</span><i>›</i></button>'}
        <a class="mono" style="display:inline-block;margin-top:14px;font-size:12px;text-decoration:underline" target="_blank" rel="noopener"
           href="https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(`Hi Jasmine C., I'd like to ask about "${p.name}" (${location.href})`)}">Questions? Chat on WhatsApp</a>
        <div class="perks">
          <div>${icon.truck}<span>Free delivery over Rs. 5,000 · Rs. 250 otherwise · 2–5 working days</span></div>
          <div>${icon.cash}<span>Cash on Delivery, JazzCash, EasyPaisa & Bank Transfer</span></div>
          <div>${icon.swap}<span>Easy 7-day exchange on unworn items with tags</span></div>
        </div>
        <details class="acc" open><summary>Details</summary><div>${esc(p.description)}<br><br>Colour: ${esc(p.colors.join(', '))}<br>SKU: JC-${String(p.id).padStart(4, '0')}</div></details>
        <details class="acc"><summary>Care</summary><div>${care(p.category)}</div></details>
        <details class="acc"><summary>Delivery & returns</summary><div>Orders are dispatched within 24 hours via TCS / Leopards. Major cities 2–3 days, rest of Pakistan 3–5 days. Exchanges accepted within 7 days of delivery. Sale items are exchange-only.</div></details>
      </div>`;

    const z = $('#zoom');
    z.onmousemove = (e) => {
      const r = z.getBoundingClientRect();
      $('img', z).style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
    };
    z.onclick = () => z.classList.toggle('zoom');
    z.onmouseleave = () => z.classList.remove('zoom');

    $('#qMinus').onclick = () => { state.qty = Math.max(1, state.qty - 1); draw(); };
    $('#qPlus').onclick = () => { if (state.qty < p.stock) { state.qty++; draw(); } else toast(`Only ${p.stock} in stock.`, { error: true }); };
    const add = () => requireSize(root, p, state) && cart.add(p, state);
    $('#addBtn').onclick = () => { if (add()) { toast(`${p.name} added to bag`, { link: { href: '#', text: 'View bag' } }); bindToastCart(); } };
    const buy = $('#buyNow');
    if (buy) buy.onclick = () => { if (add()) location.href = '/checkout'; };
  };

  bindOptions(root, p, state, draw);
  draw();

  if (data.related.length) {
    $('#relatedWrap').hidden = false;
    $('#related').innerHTML = data.related.map((x) => productCard(x)).join('');
  }
})();

export { openCart };
