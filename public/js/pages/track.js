import { $, api, rs, esc, qs, lineItemHtml } from '../app.js';

const STEPS = ['Pending', 'Confirmed', 'Shipped', 'Delivered'];
const f = $('#trackForm');

if (qs('order')) f.order.value = qs('order');
try { const c = JSON.parse(localStorage.getItem('jc_customer')); if (c?.phone) f.phone.value = c.phone; } catch { /* ignore */ }

f.onsubmit = async (e) => {
  e.preventDefault();
  const msg = $('#tMsg'), out = $('#tResult');
  msg.textContent = '';
  out.innerHTML = '';
  try {
    const o = await api(`/orders/track?order_no=${encodeURIComponent(f.order.value.trim())}&phone=${encodeURIComponent(f.phone.value)}`);
    const step = STEPS.indexOf(o.status);
    out.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
          <div><div class="eyebrow">Order</div><div class="display" style="font-size:30px">${esc(o.order_no)}</div></div>
          <span class="status-pill status-${esc(o.status)}">${esc(o.status)}</span>
        </div>
        ${o.status === 'Cancelled' ? '<p class="form-msg err">This order was cancelled. Contact us if this is unexpected.</p>'
          : `<div class="timeline">${STEPS.map((s, i) => `<div class="${i <= step ? 'done' : ''}">${s}</div>`).join('')}</div>`}
        <div class="mono" style="font-size:12px;color:var(--muted);margin-bottom:10px">Placed ${new Date(o.created_at.replace(' ', 'T') + 'Z').toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })} · ${esc(o.payment_method)} · Deliver to ${esc(o.city)}</div>
        ${o.items.map((i) => lineItemHtml({ ...i, slug: '', image: i.image }, false)).join('')}
        <div style="max-width:340px;margin-left:auto;margin-top:12px">
          <div class="sum-row"><span>Subtotal</span><span>${rs(o.subtotal)}</span></div>
          ${o.discount ? `<div class="sum-row"><span>Discount ${o.promo_code ? `(${esc(o.promo_code)})` : ''}</span><span class="disc">− ${rs(o.discount)}</span></div>` : ''}
          <div class="sum-row"><span>Delivery</span><span>${o.shipping ? rs(o.shipping) : 'FREE'}</span></div>
          <div class="sum-row total"><span>Total</span><span>${rs(o.total)}</span></div>
        </div>
      </div>`;
  } catch (err) { msg.textContent = err.message; }
};

if (qs('order') && f.phone.value) f.requestSubmit();
