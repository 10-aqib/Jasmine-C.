import { $, $$, api, img, rs, esc, icon, productCard, skeletons, priceHtml, reveal } from '../app.js';

/* ---------- Hero product switcher ---------- */
const HERO_SLUGS = ['zara-chikankari-anarkali', 'noor-embroidered-lawn-3-pc', 'laal-flowing-gown', 'teal-wrap-maxi-dress', 'sitara-bridal-lehenga'];

async function initHero() {
  const frame = $('#heroFrame'), thumbs = $('#heroThumbs'), tag = $('#heroTag'), counter = $('#heroCounter');
  const all = await api('/products?limit=200');
  const items = HERO_SLUGS.map((s) => all.find((p) => p.slug === s)).filter(Boolean);
  if (!items.length) return;
  let idx = 0, timer;

  thumbs.innerHTML = items.map((p, i) => `
    <button class="thumb ${i === 0 ? 'active' : ''}" role="tab" aria-selected="${i === 0}" aria-label="${esc(p.name)}" data-i="${i}">
      <img src="${img(p.images[0], 140, 140)}" alt="">
    </button>`).join('');
  items.forEach((p) => { const pre = new Image(); pre.src = img(p.images[0], 800, 1080); });

  const show = (i, first = false) => {
    idx = (i + items.length) % items.length;
    const p = items[idx];
    const old = $('img', frame);
    const im = new Image();
    im.src = img(p.images[0], 800, 1080);
    im.alt = p.name;
    if (!first) im.className = 'entering';
    frame.append(im);
    requestAnimationFrame(() => requestAnimationFrame(() => im.classList.remove('entering')));
    if (old) { old.classList.add('leaving'); setTimeout(() => old.remove(), 700); }
    tag.innerHTML = `<div class="eyebrow">${esc(p.subcategory)} · ${p.stock} left</div><b>${esc(p.name)}</b>${priceHtml(p, 'prices')}<a href="/product?slug=${p.slug}" aria-label="View ${esc(p.name)}"></a>`;
    $$('.thumb', thumbs).forEach((t, k) => { t.classList.toggle('active', k === idx); t.setAttribute('aria-selected', k === idx); });
    counter.textContent = `0${idx + 1} / 0${items.length}`;
  };
  const auto = () => { clearInterval(timer); timer = setInterval(() => show(idx + 1), 5000); };
  thumbs.addEventListener('click', (e) => { const t = e.target.closest('.thumb'); if (t) { show(+t.dataset.i); auto(); } });
  thumbs.addEventListener('mouseover', (e) => { const t = e.target.closest('.thumb'); if (t && +t.dataset.i !== idx) { show(+t.dataset.i); auto(); } });
  show(0, true);
  auto();
}

/* ---------- Latest arrivals carousel ---------- */
async function initArrivals() {
  const track = $('#arrivals');
  track.innerHTML = skeletons(4);
  const items = await api('/products?new=1&sort=newest&limit=12');
  track.innerHTML = items.map((p) => productCard(p)).join('');
  const prev = $('#arrPrev'), next = $('#arrNext'), bar = $('#arrProgress');
  prev.innerHTML = icon.arrowL; next.innerHTML = icon.arrowR;
  const step = () => track.firstElementChild.getBoundingClientRect().width + 28;
  prev.onclick = () => track.scrollBy({ left: -step(), behavior: 'smooth' });
  next.onclick = () => track.scrollBy({ left: step(), behavior: 'smooth' });
  const update = () => {
    const max = track.scrollWidth - track.clientWidth;
    const vis = track.clientWidth / track.scrollWidth;
    bar.style.width = vis * 100 + '%';
    bar.style.left = (max ? (track.scrollLeft / max) * (1 - vis) * 100 : 0) + '%';
    prev.disabled = track.scrollLeft < 4;
    next.disabled = track.scrollLeft > max - 4;
  };
  track.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
}

/* ---------- Chips + categories ---------- */
async function initCategories() {
  const cats = await api('/categories');
  const chipNames = ['Lawn', 'Pret', 'Anarkali', 'Formals', 'Bridal', 'Dresses', 'Co-ords', 'Coats', 'Shawls', 'Heels', 'Flats', 'Handbags', 'Earrings', 'Necklaces', 'Sunglasses'];
  const chipHtml = chipNames.map((c) => `<a href="/shop?q=${encodeURIComponent(c)}">${c}</a>`).join('');
  $('#chips').innerHTML = chipHtml + chipHtml;
  $('#cats').innerHTML = cats.map((c) => `
    <a class="cat-tile" href="/shop?category=${c.slug}">
      <img src="${img(c.image, 500, 667)}" alt="${esc(c.name)}" loading="lazy">
      <div><h3>${esc(c.name)}</h3><span>${c.count} styles →</span></div>
    </a>`).join('');
  reveal($('#cats').parentElement);
}

/* ---------- Explore (best sellers) ---------- */
async function initExplore() {
  const want = ['ayla-sequin-co-ord', 'noir-ruffle-wool-coat', 'ruby-top-handle-bag'];
  const all = await api('/products?best=1&limit=200');
  const best = want.map((s) => all.find((p) => p.slug === s)).filter(Boolean);
  const labels = ['Best Seller', 'Restocked', 'Staff Pick'];
  $('#explore').innerHTML = best.map((p, i) => `
    <a class="ex-card" href="/product?slug=${p.slug}">
      <img src="${img(p.images[0], 800, 1000)}" alt="${esc(p.name)}" loading="lazy">
      <span class="flag">${labels[i]}</span>
      <div class="ex-body"><h3>${esc(p.name)}</h3>${priceHtml(p)}<span class="ex-cta">Shop now →</span></div>
    </a>`).join('');
}

/* ---------- Deals ---------- */
async function initDeals() {
  const el = $('#deals');
  el.innerHTML = skeletons(4);
  const deals = await api('/products?sale=1&sort=discount&limit=4');
  el.innerHTML = deals.map((p) => productCard(p, { showCat: true })).join('');
}

/* ---------- Countdown (rolls to the next Sunday midnight PKT) ---------- */
function initCountdown() {
  const el = $('#countdown');
  const target = () => {
    const now = new Date();
    const pk = new Date(now.getTime() + (now.getTimezoneOffset() + 300) * 60000);
    const end = new Date(pk);
    end.setDate(pk.getDate() + ((7 - pk.getDay()) % 7 || 7));
    end.setHours(0, 0, 0, 0);
    return now.getTime() + (end - pk);
  };
  let end = target();
  const tick = () => {
    let d = Math.max(0, end - Date.now());
    if (!d) end = target();
    const parts = [['Days', 864e5], ['Hours', 36e5], ['Mins', 6e4], ['Secs', 1e3]].map(([l, ms]) => {
      const v = Math.floor(d / ms); d -= v * ms; return `<div><b>${String(v).padStart(2, '0')}</b><span>${l}</span></div>`;
    });
    el.innerHTML = parts.join('');
  };
  tick();
  setInterval(tick, 1000);
}

/* ---------- Scroll-driven sections ---------- */
function initScrollFx() {
  const lived = $('#lived'), sticky = $('.lived-sticky', lived), cta = $('#ctaImg');
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const fx = () => {
    const r = lived.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight));
    const grow = clamp(p / 0.55);
    sticky.style.setProperty('--w', 55 + 45 * grow + '%');
    sticky.style.setProperty('--h', 60 + 40 * grow + '%');
    sticky.style.setProperty('--s', 1.15 - 0.15 * grow);
    sticky.style.setProperty('--o', 0.05 + 0.3 * grow);
    sticky.style.setProperty('--t', clamp((p - 0.35) / 0.15));
    sticky.style.setProperty('--t2', clamp((p - 0.45) / 0.15));
    sticky.style.setProperty('--t3', clamp((p - 0.55) / 0.15));
    const c = cta.parentElement.getBoundingClientRect();
    if (c.top < innerHeight && c.bottom > 0) cta.style.transform = `translateY(${(c.top / innerHeight) * -40}px)`;
  };
  addEventListener('scroll', fx, { passive: true });
  addEventListener('resize', fx);
  fx();
}

$$('.testi-top span').forEach((s) => { s.outerHTML = icon.quote; });

initCountdown();
initScrollFx();
Promise.all([initHero(), initArrivals(), initCategories(), initExplore(), initDeals()])
  .catch((e) => console.error(e));
