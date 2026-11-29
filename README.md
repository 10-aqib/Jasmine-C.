# Jasmine C. — Women's Fashion Store (Pakistan)

Full-stack e-commerce site for **Jasmine C.**: eastern pret, formals & bridal, western wear, winter edit, shoes, bags, jewellery and accessories. Prices in PKR, real discounts, sale countdown, promo codes, Cash on Delivery / Bank Transfer / JazzCash / EasyPaisa checkout, order tracking and an admin panel.

## Stack
- **Backend:** Node.js 22.13+ · Express · SQLite (built-in `node:sqlite`, no native build)
- **Frontend:** HTML, CSS, vanilla JS modules (no build step)

## Run locally
```bash
npm install
npm start
```
Open http://localhost:3000. The database (`data/jasmine.db`) is created and seeded with 50 products on first start.

| Env var | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `ADMIN_KEY` | `jasmine-admin` | Key for `/admin` — **change in production** |
| `DB_PATH` | `data/jasmine.db` | SQLite file location |

Reset products & orders: `npm run seed`

## Pages
| URL | Feature |
|---|---|
| `/` | Split hero with product switcher, marquee, latest arrivals carousel, best sellers, categories, winter sale countdown, scroll-zoom banner, testimonials, CTA |
| `/shop` | Filters (category, sale, new, best, size, price), sort, search |
| `/product?slug=…` | Sizes, colours, qty, stock, zoom, wishlist, WhatsApp, related |
| `/checkout` | PK phone validation, cities, promo codes, free delivery over Rs. 5,000 (else Rs. 250) |
| `/track` | Order status by order number + phone |
| `/wishlist`, `/about`, `/contact` | Wishlist, brand story, contact form, size guide, FAQs |
| `/admin` | Revenue/KPIs, order status (stock auto-restored on cancel), product CRUD, promo codes, messages, subscribers |

Promo codes: `JASMINE10` (10%), `WELCOME500` (Rs. 500 off over Rs. 4,000), `WINTER20` (20% off over Rs. 10,000).

## Deploy
Any Node host with a persistent disk (Render, Railway, Fly.io, a VPS). Set `ADMIN_KEY`, and point `DB_PATH` at the persistent volume. Serverless hosts (e.g. Vercel) are not suitable because SQLite needs a writable disk.

Product photos are served from Unsplash. Replace them with your own via the admin panel (image URL field).
