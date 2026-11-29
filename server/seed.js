import { db, saveNow } from './db.js';
import { fileURLToPath } from 'node:url';

const U = (id) => `https://images.unsplash.com/photo-${id}`;

const CLOTH = ['XS', 'S', 'M', 'L', 'XL'];
const SHOE = ['36', '37', '38', '39', '40', '41'];
const ONE = ['One Size'];

// [name, category, subcategory, price, compare, stock, sizes, colors, imageIds, badge, isNew, isBest, description]
const PRODUCTS = [
  // Eastern
  ['Noor Embroidered Lawn 3-Pc', 'eastern', 'Pret', 8990, 11990, 14, CLOTH, ['Mustard', 'Mint'], ['1605763240000-7e93b172d754'], 'Best Seller', 1, 1,
    'Breathable premium lawn shirt with hand-finished neckline embroidery, paired with straight trousers and a printed chiffon dupatta. Made for long Pakistani summers.'],
  ['Zara Chikankari Anarkali', 'eastern', 'Pret', 9490, 0, 9, CLOTH, ['Ivory', 'Powder Blue'], ['1583391733956-3750e0ff4e8b'], 'New', 1, 1,
    'Flowing anarkali with delicate chikankari threadwork across the yoke and hem. Light, graceful and perfect for daytime events.'],
  ['Mehr Banarsi Silk Saree', 'eastern', 'Formal', 18500, 24000, 5, ONE, ['Plum Gold'], ['1610030469983-98e550d6193c'], 'Limited', 0, 0,
    'Rich banarsi silk saree woven with zari borders. Comes with an unstitched blouse piece.'],
  ['Gul Printed Kurta Set', 'eastern', 'Pret', 5490, 6990, 22, CLOTH, ['Emerald', 'Coral'], ['1597983073493-88cd35cf93b0'], 'Sale', 1, 0,
    'Two-piece printed kurta with cigarette pants. Soft cambric fabric for everyday comfort.'],
  ['Rania Floral Maxi', 'eastern', 'Pret', 7990, 9990, 11, CLOTH, ['Rose'], ['1622122201714-77da0ca8e5d2'], '', 0, 0,
    'Floor-length floral maxi with a flattering waistline and soft flare. Pair with juttis or block heels.'],

  // Formals & Bridal
  ['Sitara Bridal Lehenga', 'formals', 'Bridal', 89500, 110000, 3, CLOTH, ['Red Gold'], ['1617627143750-d86bc21e42bb'], 'Made to Order', 0, 1,
    'Hand-embellished bridal lehenga with zardozi, dabka and sequin work on raw silk. Includes blouse and net dupatta.'],
  ['Laal Flowing Gown', 'formals', 'Evening', 15990, 0, 7, CLOTH, ['Crimson'], ['1595777457583-95e059d581b8'], 'Staff Pick', 1, 1,
    'A dramatic georgette gown with a full sweeping skirt. Designed to move beautifully at weddings and dinners.'],
  ['Plum Off-Shoulder Gown', 'formals', 'Evening', 13500, 17999, 6, CLOTH, ['Plum'], ['1566174053879-31528523f8ae'], 'Sale', 0, 0,
    'Sculpted off-shoulder gown in stretch crepe for a clean, elegant silhouette.'],
  ['Ayla Sequin Co-ord', 'formals', 'Party', 16500, 22000, 8, CLOTH, ['Wine'], ['1550614000-4895a10e1bfd'], 'Sale', 0, 1,
    'Sequinned crop top and tiered skirt co-ord. Made for mehndi nights and festive evenings.'],
  ['Pari Frill Organza Dress', 'formals', 'Party', 12990, 0, 10, CLOTH, ['Blush'], ['1581044777550-4cfa60707c03'], 'New', 1, 0,
    'Soft organza dress with layered frills and printed florals. Romantic, light and photo-ready.'],

  // Western
  ['Ivory Ruffle Mini Dress', 'western', 'Dresses', 4990, 6990, 18, CLOTH, ['Ivory'], ['1515372039744-b8f02a3ae446'], 'Sale', 1, 1,
    'Off-shoulder ruffle mini in cotton poplin. Easy, fresh and summer-ready.'],
  ['Teal Wrap Maxi Dress', 'western', 'Dresses', 7490, 0, 12, CLOTH, ['Teal'], ['1609357605129-26f69add5d6e'], 'New', 1, 0,
    'Wrap-front maxi in fluid crepe with bishop sleeves and a tiered hem.'],
  ['Scarlet Belted Midi', 'western', 'Dresses', 5990, 7490, 15, CLOTH, ['Scarlet'], ['1572804013309-59a88b7e92f1'], 'Sale', 0, 1,
    'Printed fit-and-flare midi with a matching statement belt.'],
  ['Rose Garden Floral Dress', 'western', 'Dresses', 4590, 0, 20, CLOTH, ['Cream Floral'], ['1496747611176-843222e1e57c'], '', 1, 0,
    'Lightweight floral wrap dress that works from brunch to beach.'],
  ['Indigo Denim Shirt Dress', 'western', 'Dresses', 4290, 5490, 16, CLOTH, ['Light Indigo'], ['1591369822096-ffd140ec948f'], 'Sale', 0, 0,
    'Classic button-through denim dress with a cinched waist.'],
  ['Sky Slit Maxi Dress', 'western', 'Dresses', 6890, 0, 9, CLOTH, ['Sky Blue'], ['1539008835657-9e8e9680c956'], '', 1, 0,
    'Breezy V-neck maxi with a front slit and tie waist.'],
  ['Polka Puff Sleeve Dress', 'western', 'Dresses', 4990, 6290, 13, CLOTH, ['Red Polka'], ['1502716119720-b23a93e5fe1b'], 'Sale', 0, 0,
    'Puff-sleeve polka midi in soft viscose. Timeless and easy to style.'],
  ['Maroon Corduroy Midi', 'western', 'Dresses', 5590, 0, 8, CLOTH, ['Maroon'], ['1585487000160-6ebcfceb0d03'], '', 0, 0,
    'Fine-wale corduroy shirt dress with a gathered skirt. A cosy winter staple.'],
  ['Classic Bow Blouse', 'western', 'Tops', 3490, 4290, 25, CLOTH, ['White'], ['1583846717393-dc2412c95ed7'], 'Sale', 0, 1,
    'Crisp white blouse with a slim neck bow. Office to dinner in one piece.'],
  ['Daisy Embroidered Shirt', 'western', 'Tops', 3990, 0, 19, CLOTH, ['White'], ['1564257631407-4deb1f99d992'], 'New', 1, 0,
    'Relaxed cotton shirt with tonal daisy embroidery.'],
  ['Blush Jogger Trousers', 'western', 'Bottoms', 3290, 3990, 21, CLOTH, ['Blush'], ['1594633312681-425c7b97ccd1'], 'Sale', 0, 0,
    'Soft drape joggers with an elastic waist and cuffed hem.'],
  ['Olive Belted Jumpsuit', 'western', 'Jumpsuits', 4790, 5990, 10, CLOTH, ['Olive'], ['1618932260643-eee4a2f652a6'], 'Sale', 0, 0,
    'Sleeveless short jumpsuit with a self-tie belt.'],

  // Winter
  ['Cream Knit Poncho', 'winter', 'Knitwear', 3990, 5490, 17, ONE, ['Cream'], ['1434389677669-e08b4cac3105'], 'Sale', 1, 1,
    'Chunky knit poncho with fringe edges. Throw it over kurtas or jeans.'],
  ['Noir Ruffle Wool Coat', 'winter', 'Coats', 15990, 21990, 6, CLOTH, ['Black'], ['1554412933-514a83d2f3c8'], 'Sale', 0, 1,
    'Tailored wool-blend coat with ruffle placket and gold buttons.'],
  ['Tartan Longline Coat', 'winter', 'Coats', 12990, 16990, 7, CLOTH, ['Navy Check'], ['1485968579580-b6d095142e6e'], 'Sale', 0, 0,
    'Longline check coat with notch lapels. Warm enough for Islamabad winters.'],
  ['Charcoal Wool Shawl', 'winter', 'Shawls', 3490, 4490, 30, ONE, ['Charcoal'], ['1520903920243-00d872a2d1c9'], 'Sale', 1, 0,
    'Pure wool shawl with a soft brushed finish. Generous size for wrapping.'],

  // Shoes
  ['Bloom Print Stilettos', 'shoes', 'Heels', 6490, 7990, 9, SHOE, ['Blue Floral'], ['1543163521-1bf539c55dd2'], 'Sale', 0, 1,
    'Pointed stilettos printed with bold florals. 9 cm heel with cushioned insole.'],
  ['Navy Suede Pumps', 'shoes', 'Heels', 5490, 0, 12, SHOE, ['Navy'], ['1515347619252-60a4bf4fff4f'], '', 1, 0,
    'Classic almond-toe pumps in soft suede. 8 cm heel.'],
  ['Noir Pointed Heels', 'shoes', 'Heels', 4990, 6490, 14, SHOE, ['Black'], ['1596703263926-eb0762ee17e4'], 'Sale', 0, 1,
    'Sleek black heels that go with everything. Padded footbed for long events.'],
  ['Cherry Strap Platforms', 'shoes', 'Sandals', 4590, 0, 11, SHOE, ['Cherry'], ['1562273138-f46be4ebdf33'], 'New', 1, 0,
    'Cross-strap leather platforms on a light wooden-look sole.'],
  ['Sand Buckle Slides', 'shoes', 'Flats', 3290, 3990, 20, SHOE, ['Sand'], ['1603487742131-4160ec999306'], 'Sale', 0, 0,
    'Double-buckle slides with a contoured cork footbed.'],
  ['Mint Leather Brogues', 'shoes', 'Flats', 5990, 0, 8, SHOE, ['Mint'], ['1560343090-f0409e92791a'], '', 1, 0,
    'Lace-up leather brogues in a fresh mint shade.'],

  // Bags
  ['Ruby Top-Handle Bag', 'bags', 'Handbags', 8990, 11500, 7, ONE, ['Ruby Red'], ['1584917865442-de89df76afd3'], 'Sale', 0, 1,
    'Structured top-handle bag with a polished turn-lock and detachable strap.'],
  ['Rattan Weekend Bag', 'bags', 'Handbags', 6490, 0, 9, ONE, ['Natural'], ['1590874103328-eac38a683ce7'], 'New', 1, 0,
    'Hand-woven rattan body with a leather flap. Holiday-ready.'],
  ['Blush Chain Crossbody', 'bags', 'Crossbody', 4990, 6490, 15, ONE, ['Blush'], ['1566150905458-1bf1fc113f0d'], 'Sale', 1, 1,
    'Compact chevron crossbody with a gold chain strap.'],
  ['Teal Satchel', 'bags', 'Handbags', 7490, 0, 6, ONE, ['Teal'], ['1594223274512-ad4803739b7c'], '', 0, 0,
    'Everyday satchel with a push-lock and roomy interior.'],
  ['Wine Croc Mini Bag', 'bags', 'Mini Bags', 5490, 6990, 10, ONE, ['Wine'], ['1575032617751-6ddec2089882'], 'Sale', 0, 0,
    'Croc-effect mini bag with a jewelled clasp. Fits phone, card and lipstick.'],
  ['Everyday Black Tote', 'bags', 'Totes', 5990, 0, 18, ONE, ['Black'], ['1614179689702-355944cd0918'], 'Restocked', 0, 1,
    'Minimal structured tote with laptop sleeve.'],

  // Jewellery
  ['Infinity Crystal Bracelet', 'jewellery', 'Bracelets', 2990, 3990, 24, ONE, ['Rose Gold'], ['1611591437281-460bfbe1220a'], 'Sale', 0, 1,
    'Rose-gold tone bracelet set with an infinity crystal pattern.'],
  ['Sapphire Drop Earrings', 'jewellery', 'Earrings', 3490, 0, 16, ONE, ['Silver Blue'], ['1535632066927-ab7c9ab60908'], 'Staff Pick', 1, 0,
    'Statement drop earrings with sapphire-tone stones and cubic zirconia halo.'],
  ['Crescent Moon Pendant', 'jewellery', 'Necklaces', 2490, 0, 20, ONE, ['Gold'], ['1599643478518-a784e5dc4c8f'], '', 1, 0,
    'Layered gold-tone chain with crescent and gem pendant.'],
  ['Gold Hoop Pair', 'jewellery', 'Earrings', 1890, 2490, 35, ONE, ['Gold'], ['1617038220319-276d3cfab638'], 'Sale', 0, 1,
    'Chunky textured hoops. Lightweight for all-day wear.'],
  ['Blue Heart Earrings', 'jewellery', 'Earrings', 1490, 0, 28, ONE, ['Blue'], ['1630019852942-f89202989a59'], 'New', 1, 0,
    'Crystal heart drops on gold-tone hooks.'],
  ['Chunky Gold Chain Bracelet', 'jewellery', 'Bracelets', 2290, 0, 22, ONE, ['Gold'], ['1602173574767-37ac01994b2a'], '', 0, 0,
    'Bold link bracelet with toggle closure.'],
  ['Classic Pearl Necklace', 'jewellery', 'Necklaces', 4990, 6490, 12, ONE, ['Pearl White'], ['1515562141207-7a88fb7ce338'], 'Sale', 0, 1,
    'Single-strand pearl necklace with crystal clasp. Comes in a gift box.'],
  ['Heart Pave Pendant', 'jewellery', 'Necklaces', 2790, 0, 15, ONE, ['Silver'], ['1588444837495-c6cfeb53f32d'], '', 0, 0,
    'Open heart pendant set with sparkling pave stones on a fine silver-tone chain.'],

  // Accessories
  ['Round Gold-Frame Sunglasses', 'accessories', 'Sunglasses', 2490, 3290, 26, ONE, ['Gold Green'], ['1511499767150-a48a237f0083'], 'Sale', 0, 1,
    'Round metal frames with UV400 tinted lenses. Includes case.'],
  ['Straw Sun Hat', 'accessories', 'Hats', 2190, 0, 14, ONE, ['Natural'], ['1503185912284-5271ff81b9a8'], '', 1, 0,
    'Wide-brim straw hat for sunny days in the north.'],
  ['Wide Brim Fedora', 'accessories', 'Hats', 2690, 0, 9, ONE, ['Taupe'], ['1617922001439-4a2e6562f328'], 'New', 1, 0,
    'Felt fedora with a structured wide brim.'],
  ['Rose Glow Brush Set', 'accessories', 'Beauty', 2990, 3990, 30, ONE, ['Rose Gold'], ['1596462502278-27bfdc403348'], 'Sale', 0, 1,
    'Twelve-piece vegan brush set with rose-gold ferrules and travel pouch.'],
];

const PROMOS = [
  ['JASMINE10', 'percent', 10, 0, '10% off your order'],
  ['WELCOME500', 'flat', 500, 4000, 'Rs. 500 off orders above Rs. 4,000'],
  ['WINTER20', 'percent', 20, 10000, '20% off orders above Rs. 10,000'],
];

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export function seed({ reset = false } = {}) {
  if (reset) db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM products; DELETE FROM promo_codes;');
  const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (count > 0) return false;

  const insert = db.prepare(`INSERT INTO products
    (slug, name, category, subcategory, description, price, compare_price, stock, sizes, colors, images, badge, is_new, is_best, rating, reviews)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  PRODUCTS.forEach(([name, cat, sub, price, compare, stock, sizes, colors, imgs, badge, isNew, isBest, desc], i) => {
    insert.run(slugify(name), name, cat, sub, desc, price, compare, stock,
      JSON.stringify(sizes), JSON.stringify(colors), JSON.stringify(imgs.map(U)),
      badge, isNew, isBest, Number((4.5 + ((i * 7) % 5) / 10).toFixed(1)), 12 + ((i * 37) % 180));
  });

  const promo = db.prepare('INSERT OR REPLACE INTO promo_codes (code, type, value, min_total, description) VALUES (?,?,?,?,?)');
  PROMOS.forEach((p) => promo.run(...p));
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const reset = process.argv.includes('--reset');
  console.log(seed({ reset }) ? `Seeded ${PRODUCTS.length} products.` : 'Database already has products (use --reset).');
  saveNow();
}
