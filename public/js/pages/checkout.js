import { $, $$, api, rs, esc, icon, cart, lineItemHtml, shipMeterHtml, openCart, BRAND } from '../app.js';

const PAY = [
  ['Cash on Delivery', 'Pay in cash when your parcel arrives.'],
  ['Bank Transfer', 'Transfer to our Meezan Bank account. Order ships once payment is confirmed.'],
  ['JazzCash', `Send to JazzCash ${BRAND.phone} and share the screenshot on WhatsApp.`],
  ['EasyPaisa', `Send to EasyPaisa ${BRAND.phone} and share the screenshot on WhatsApp.`],
];
const BANK = `<b>Meezan Bank</b><br>Account title: Jasmine C. Clothing<br>Account #: 0102-0104567890<br>IBAN: PK36MEZN0001020104567890`;

let promo = null;
const saved = (() => { try { return JSON.parse(localStorage.getItem('jc_customer')) || {}; } catch { return {}; } })();

function totals() {
  const subtotal = cart.subtotal;
  let discount = 0;
  if (promo) discount = promo.type === 'flat' ? Math.min(promo.value, subtotal) : Math.round(subtotal * promo.value / 100);
  const after = subtotal - discount;
  const shipping = after >= BRAND.freeShip || !subtotal ? 0 : BRAND.shipFee;
  return { subtotal, discount, shipping, total: after + shipping };
}

function renderSummary() {
  if (!cart.items.length) {
    $('#checkoutRoot').innerHTML = `<div class="empty" style="padding:120px 0"><div class="display">Your bag is empty</div><p>Add a few pieces you love, then come back here.</p><a href="/shop" class="btn"><span>Continue shopping</span><i>›</i></a></div>`;
    return false;
  }
  $('#sumItems').innerHTML = cart.items.map((i) => lineItemHtml(i, false)).join('');
  const t = totals();
  $('#sumTotals').innerHTML = `
    ${shipMeterHtml(t.subtotal - t.discount)}
    <div class="sum-row"><span>Subtotal</span><span>${rs(t.subtotal)}</span></div>
    ${cart.savings ? `<div class="sum-row"><span>Sale savings</span><span class="disc">${rs(cart.savings)} saved</span></div>` : ''}
    ${t.discount ? `<div class="sum-row"><span>Promo (${esc(promo.code)}) <button type="button" id="rmPromo" class="mono" style="font-size:10px;text-decoration:underline">remove</button></span><span class="disc">− ${rs(t.discount)}</span></div>` : ''}
    <div class="sum-row"><span>Delivery</span><span>${t.shipping ? rs(t.shipping) : 'FREE'}</span></div>
    <div class="sum-row total"><span>Total (PKR)</span><span>${rs(t.total)}</span></div>`;
  $('#placeLabel').textContent = `Place order — ${rs(t.total)}`;
  const rm = $('#rmPromo');
  if (rm) rm.onclick = () => { promo = null; $('#promoMsg').textContent = ''; renderSummary(); };
  return true;
}

async function applyPromo(code) {
  const msg = $('#promoMsg');
  code = code.trim().toUpperCase();
  if (!code) return;
  try {
    const r = await api('/promo/validate', { method: 'POST', body: { code, subtotal: cart.subtotal } });
    promo = { code: r.code, type: r.type, value: r.value };
    msg.className = 'form-msg ok'; msg.textContent = `${r.code} applied — ${r.description}.`;
    $('#promoInput').value = r.code;
  } catch (e) {
    promo = null;
    msg.className = 'form-msg err'; msg.textContent = e.message;
  }
  renderSummary();
}

function validate(f) {
  let ok = true;
  const set = (name, valid) => { f[name].closest('.field').classList.toggle('invalid', !valid); if (!valid) ok = false; };
  set('fullname', f.fullname.value.trim().length >= 2);
  set('phone', /^(\+92|0092|0)?3\d{9}$/.test(f.phone.value.replace(/[\s-]/g, '')));
  set('email', !f.email.value || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value));
  set('city', !!f.city.value);
  set('address', f.address.value.trim().length >= 8);
  if (!ok) $('.field.invalid input, .field.invalid select', f)?.focus();
  return ok;
}

function success(order, form) {
  const pm = form.payment_method.value;
  const manual = pm !== 'Cash on Delivery';
  $('#checkoutRoot').innerHTML = `
    <div class="success">
      <div class="tick">${icon.check}</div>
      <h1 class="display h-lg">Thank you, ${esc(form.fullname.value.split(' ')[0])}!</h1>
      <p class="muted">Your order has been placed. We'll call or SMS you on <b>${esc(form.phone.value)}</b> to confirm before dispatch.</p>
      <div class="order-no">Order # <b>${order.order_no}</b></div>
      <div class="card" style="text-align:left">
        <div class="sum-row"><span>Subtotal</span><span>${rs(order.subtotal)}</span></div>
        ${order.discount ? `<div class="sum-row"><span>Discount</span><span class="disc">− ${rs(order.discount)}</span></div>` : ''}
        <div class="sum-row"><span>Delivery</span><span>${order.shipping ? rs(order.shipping) : 'FREE'}</span></div>
        <div class="sum-row total"><span>Total</span><span>${rs(order.total)}</span></div>
        <div class="sum-row"><span>Payment</span><span>${esc(pm)}</span></div>
      </div>
      ${manual ? `<div class="bank-box">Please send <b>${rs(order.total)}</b> ${pm === 'Bank Transfer' ? 'to:<br>' + BANK : `via ${pm} to <b>${BRAND.phone}</b>`}<br><br>Use <b>${order.order_no}</b> as the reference and share the receipt on
        <a href="https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(`Payment for order ${order.order_no}`)}" target="_blank" rel="noopener" style="text-decoration:underline">WhatsApp</a>.</div>` : ''}
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:24px">
        <a href="/track?order=${order.order_no}" class="btn"><span>Track order</span><i>›</i></a>
        <a href="/shop" class="btn btn--ghost"><span>Continue shopping</span><i>›</i></a>
      </div>
    </div>`;
  scrollTo({ top: 0, behavior: 'smooth' });
}

(async () => {
  const f = $('#coForm');
  if (!f) return;
  $('#crumbBag').onclick = (e) => { e.preventDefault(); openCart(); };
  await cart.refresh();

  try {
    const cfg = await api('/config');
    $('#city').insertAdjacentHTML('beforeend', cfg.cities.map((c) => `<option>${c}</option>`).join(''));
  } catch { /* city list optional */ }
  $('#payOpts').innerHTML = PAY.map(([v, d], i) => `<label class="pay-opt"><input type="radio" name="payment_method" value="${v}" ${i === 0 ? 'checked' : ''}><span><b>${v}</b><small>${d}</small></span></label>`).join('');

  if (saved.name) f.fullname.value = saved.name;
  ['phone', 'email', 'city', 'address'].forEach((k) => { if (saved[k]) f[k].value = saved[k]; });
  if (!renderSummary()) return;

  $('#promoForm').onsubmit = (e) => { e.preventDefault(); applyPromo($('#promoInput').value); };
  $$('[data-code]').forEach((b) => (b.onclick = () => applyPromo(b.dataset.code)));
  document.addEventListener('click', (e) => { if (e.target.closest('#cartDrawer [data-act]')) setTimeout(() => { if (!cart.items.length) renderSummary(); else if (promo) applyPromo(promo.code); else renderSummary(); }); });

  f.onsubmit = async (e) => {
    e.preventDefault();
    const msg = $('#coMsg');
    msg.textContent = '';
    if (!validate(f)) return;
    const btn = $('#placeBtn');
    btn.disabled = true;
    $('#placeLabel').textContent = 'Placing order…';
    const body = {
      name: f.fullname.value, phone: f.phone.value, email: f.email.value, city: f.city.value,
      address: f.address.value + (f.postal.value ? `, ${f.postal.value}` : ''), notes: f.notes.value,
      payment_method: f.payment_method.value, promo_code: promo?.code || '',
      items: cart.items.map((i) => ({ id: i.id, qty: i.qty, size: i.size, color: i.color })),
    };
    try {
      const order = await api('/orders', { method: 'POST', body });
      try { localStorage.setItem('jc_customer', JSON.stringify({ name: body.name, phone: body.phone, email: body.email, city: body.city, address: f.address.value })); } catch { /* ignore */ }
      cart.clear();
      success(order, f);
    } catch (err) {
      msg.textContent = err.message;
      btn.disabled = false;
      renderSummary();
      cart.refresh().then(renderSummary);
    }
  };
})();
