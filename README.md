# Jasmine C. — Women's Fashion Store (Pakistan)

Full-stack e-commerce site for **Jasmine C.**: eastern pret, formals & bridal, western wear, winter edit, shoes, bags, jewellery and accessories. Prices in PKR, real discounts, sale countdown, promo codes, Cash on Delivery / Bank Transfer / JazzCash / EasyPaisa checkout, order tracking and an admin panel.

## Stack
- **Backend:** Node.js 18+ · Express · SQLite (sql.js / WebAssembly — no native build, works everywhere)
- **Frontend:** HTML, CSS, vanilla JS modules (no build step)

## Run locally
> The site needs its server. Opening `index.html` directly will not work.

**Easiest:** install Node.js LTS from https://nodejs.org, then double-click **`start-windows.bat`** (Windows) or run **`./start-mac-linux.sh`** (Mac/Linux). The browser opens http://localhost:3000.

**Manual:**
```bash
npm install
npm start
```
Then open http://localhost:3000 on the same computer. The database (`data/jasmine.db`) is created and seeded with 50 products on first start.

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

## Deploy (get a public link)
- **Render / Railway (recommended):** New Web Service → connect this repo → build `npm install`, start `npm start`. Add env `ADMIN_KEY`. Add a persistent disk and set `DB_PATH=/data/jasmine.db` so orders survive restarts.
- **Vercel:** import the repo; `vercel.json` is included. Note: on Vercel the database lives in `/tmp`, so orders reset when the server sleeps — fine for a demo, use Render/Railway for real sales.

Product photos are served from Unsplash. Replace them with your own via the admin panel (image URL field).
