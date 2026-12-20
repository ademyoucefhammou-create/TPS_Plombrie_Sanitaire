'use strict';
/* TPS PLOMBERIE SANITAIRE — zero-dependency Node.js e-commerce store.
   Requires Node.js >= 22 (uses built-in node:sqlite). Run: node server.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const UPLOADS = path.join(ROOT, 'uploads');
const PORT = parseInt(process.env.PORT || '3000', 10);
const DB_PATH = process.env.DB_PATH || path.join(ROOT, 'data.db');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'tps-admin-2026';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('tps:' + ADMIN_PASSWORD).digest('hex');
const SITE_URL = (process.env.SITE_URL || '').replace(/\/$/, '');

fs.mkdirSync(UPLOADS, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

/* ---------------- schema + seed ---------------- */
db.exec(`
CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY AUTOINCREMENT, name_ar TEXT NOT NULL, name_fr TEXT NOT NULL, icon TEXT DEFAULT '🔧', sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT, name_ar TEXT NOT NULL, name_fr TEXT DEFAULT '', description_ar TEXT DEFAULT '', description_fr TEXT DEFAULT '', brand TEXT DEFAULT '', sku TEXT DEFAULT '', category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL, retail_price INTEGER NOT NULL DEFAULT 0, wholesale_price INTEGER NOT NULL DEFAULT 0, min_wholesale_qty INTEGER NOT NULL DEFAULT 10, stock INTEGER NOT NULL DEFAULT 0, specs TEXT DEFAULT '', dimensions TEXT DEFAULT '', image TEXT DEFAULT '', featured INTEGER DEFAULT 0, is_demo INTEGER DEFAULT 0, active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT UNIQUE NOT NULL, wilaya TEXT DEFAULT '', commune TEXT DEFAULT '', address TEXT DEFAULT '', is_professional INTEGER DEFAULT 0, discount_percent INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT, order_number TEXT UNIQUE NOT NULL, customer_name TEXT NOT NULL, phone TEXT NOT NULL, wilaya TEXT DEFAULT '', commune TEXT DEFAULT '', address TEXT DEFAULT '', notes TEXT DEFAULT '', payment TEXT DEFAULT 'cod', fulfillment TEXT DEFAULT 'delivery', delivery_zone_id INTEGER, delivery_fee INTEGER DEFAULT 0, subtotal INTEGER DEFAULT 0, discount INTEGER DEFAULT 0, coupon_code TEXT DEFAULT '', total INTEGER DEFAULT 0, status TEXT DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE, product_id INTEGER, name TEXT, qty INTEGER, unit_price INTEGER, price_type TEXT);
CREATE TABLE IF NOT EXISTS coupons(id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, percent INTEGER NOT NULL DEFAULT 0, active INTEGER DEFAULT 1, note TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS delivery_zones(id INTEGER PRIMARY KEY AUTOINCREMENT, name_ar TEXT NOT NULL, name_fr TEXT DEFAULT '', fee INTEGER DEFAULT 0, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
`);

const CATEGORIES = [
  ['إكسسوارات PVC', 'Accessoires PVC', '🩶'], ['إكسسوارات PEHD', 'Accessoires PEHD', '⚫'],
  ['إكسسوارات النحاس', 'Accessoires Cuivre', '🟠'], ['إكسسوارات PPR Adara', 'Accessoires PPR Adara', '🟢'],
  ['إكسسوارات Multicouche', 'Accessoires Multicouche', '🔵'], ['خزانات المياه', "Réservoirs d'eau", '🛢️'],
  ['سخانات المياه', 'Chauffe-eau', '♨️'], ['سخانات كهربائية Cumulus', 'Cumulus électrique', '⚡'],
  ['سخانات غاز Chauffe-bain', 'Chauffe-bain gaz', '🔥'], ['رادياتورات والتدفئة', 'Radiateurs et chauffage', '🌡️'],
  ['تجهيزات صحية', 'Équipement sanitaire', '🚿'], ['أنظمة الصرف', 'Systèmes de drainage', '🕳️'],
  ['أدوات السباكة', 'Outils de plomberie', '🛠️'], ['مضخات وتزويد الماء', 'Pompes et alimentation', '💧'],
  ['أطقم الدوش وملحقاتها', 'Kits de douche', '🚿'], ['منتجات أخرى', 'Autres produits', '📦'],
];
/* [catIndex, name_ar, name_fr, brand, sku, retail, wholesale, minQty, stock, specs, dimensions, featured] — DEMO data only */
const PRODUCTS = [
  [0, 'كوع PVC ‏90° ‏(تجريبي)', 'Coude PVC 90° (démo)', 'Demo', 'DEMO-PVC-001', 250, 200, 20, 100, 'PVC — مثال تجريبي، عدّله من لوحة التحكم', 'Ø110', 1],
  [1, 'وصلة PEHD ‏(تجريبي)', 'Raccord PEHD (démo)', 'Demo', 'DEMO-PEHD-001', 450, 380, 20, 80, 'PEHD — مثال تجريبي', 'Ø32', 0],
  [2, 'وصلة نحاس ‏(تجريبي)', 'Raccord cuivre (démo)', 'Demo', 'DEMO-CU-001', 600, 500, 20, 60, 'نحاس — مثال تجريبي', 'Ø15', 0],
  [3, 'أنبوب PPR Adara أخضر ‏(تجريبي)', 'Tube PPR Adara vert (démo)', 'Adara', 'DEMO-PPR-001', 900, 750, 10, 120, 'PPR أخضر — مثال تجريبي', 'Ø25 × 4m', 1],
  [4, 'أنبوب Multicouche ‏(تجريبي)', 'Tube Multicouche (démo)', 'Demo', 'DEMO-MC-001', 350, 290, 10, 150, 'Multicouche — مثال تجريبي', 'Ø16', 1],
  [5, 'خزان ماء عمودي ‏(تجريبي)', "Réservoir d'eau vertical (démo)", 'Demo', 'DEMO-TANK-001', 18500, 17000, 2, 10, 'خزان عمودي — مثال تجريبي، السعة تُدخل من الإدارة', '1000L (démo)', 1],
  [6, 'سخان ماء ‏(تجريبي)', 'Chauffe-eau (démo)', 'Demo', 'DEMO-WH-001', 32000, 29500, 2, 8, 'مثال تجريبي', '—', 0],
  [7, 'Cumulus électrique ‏(تجريبي)', 'Cumulus électrique (démo)', 'Demo', 'DEMO-CUM-001', 45000, 42000, 2, 6, 'تخزين الماء الساخن — مثال تجريبي', '80L (démo)', 1],
  [8, 'Chauffe-bain gaz ‏(تجريبي)', 'Chauffe-bain gaz (démo)', 'Demo', 'DEMO-CB-001', 38000, 35500, 2, 7, 'تسخين فوري عند الطلب — مثال تجريبي', '10L/min (démo)', 1],
  [9, 'رادياتور ألمنيوم ‏(تجريبي)', 'Radiateur aluminium (démo)', 'Demo', 'DEMO-RAD-001', 9500, 8700, 4, 25, 'عناصر ألمنيوم — مثال تجريبي', '10 éléments (démo)', 1],
  [10, 'خلاط مغسلة ‏(تجريبي)', 'Mitigeur lavabo (démo)', 'Demo', 'DEMO-SAN-001', 5500, 4800, 6, 30, 'مثال تجريبي', '—', 0],
  [11, 'سيفون صرف ‏(تجريبي)', 'Siphon de drainage (démo)', 'Demo', 'DEMO-DR-001', 800, 650, 20, 90, 'مثال تجريبي', 'Ø40', 0],
  [12, 'مفتاح أنابيب ‏(تجريبي)', 'Clé à tube (démo)', 'Demo', 'DEMO-TL-001', 2200, 1900, 6, 40, 'أداة احترافية — مثال تجريبي', '14"', 0],
  [13, 'مضخة ماء ‏(تجريبي)', 'Pompe à eau (démo)', 'Demo', 'DEMO-PMP-001', 12500, 11200, 3, 12, 'مثال تجريبي', '0.5 HP (démo)', 0],
  [14, 'طقم دوش ‏(تجريبي)', 'Kit de douche (démo)', 'Demo', 'DEMO-SHW-001', 4200, 3600, 6, 35, 'مثال تجريبي', '—', 0],
  [15, 'شريط عزل PTFE ‏(تجريبي)', 'Ruban PTFE (démo)', 'Demo', 'DEMO-OTH-001', 150, 100, 50, 300, 'مثال تجريبي', '12m', 0],
];
const DEFAULT_SETTINGS = {
  store_name: 'TPS PLOMBERIE SANITAIRE', phone: '0557550146', whatsapp: '213557550146',
  maps_url: 'https://maps.app.goo.gl/LwEyvcnDstRmN5da8?g_st=ac',
  facebook_url: 'https://www.facebook.com/share/1K55yQvw5e/',
  tiktok_url: 'https://www.tiktok.com/@tpsplombriesanitaire',
  banner_ar: 'جميع مستلزمات السباكة في مكان واحد — البيع بالجملة والتجزئة',
  banner_fr: 'Tout le matériel de plomberie en un seul endroit — Gros et détail',
  city_ar: 'تيارت، الجزائر', city_fr: 'Tiaret, Algérie', currency: 'دج',
  pickup_enabled: '1', free_delivery_threshold: '0', low_stock_threshold: '5',
};
function seed() {
  if (db.prepare('SELECT COUNT(*) c FROM categories').get().c === 0) {
    const ins = db.prepare('INSERT INTO categories(name_ar,name_fr,icon,sort) VALUES(?,?,?,?)');
    CATEGORIES.forEach((c, i) => ins.run(c[0], c[1], c[2], i));
    const catIds = db.prepare('SELECT id FROM categories ORDER BY sort').all().map(r => r.id);
    const ip = db.prepare(`INSERT INTO products(name_ar,name_fr,description_ar,description_fr,brand,sku,category_id,retail_price,wholesale_price,min_wholesale_qty,stock,specs,dimensions,featured,is_demo)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`);
    for (const p of PRODUCTS) ip.run(p[1], p[2], 'منتج تجريبي للعرض فقط — عدّل الاسم والسعر والمخزون من لوحة التحكم أو احذفه.', 'Produit de démonstration — modifiez-le dans le panneau admin.', p[3], p[4], catIds[p[0]], p[5], p[6], p[7], p[8], p[9], p[10], p[11]);
  }
  if (db.prepare('SELECT COUNT(*) c FROM delivery_zones').get().c === 0)
    db.prepare('INSERT INTO delivery_zones(name_ar,name_fr,fee,active) VALUES(?,?,0,1)').run('تيارت (عدّل رسم التوصيل من لوحة التحكم)', 'Tiaret (configurez les frais dans admin)');
  if (db.prepare('SELECT COUNT(*) c FROM coupons').get().c === 0)
    db.prepare("INSERT INTO coupons(code,percent,active,note) VALUES('TPS10',10,0,'كوبون تجريبي معطّل — فعّله أو احذفه من لوحة التحكم')").run();
  const is = db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) is.run(k, v);
}
seed();

/* ---------------- helpers ---------------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const int = (v, d = 0) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const str = (v, max = 500) => String(v ?? '').trim().slice(0, max);
function settings() { const o = {}; for (const r of db.prepare('SELECT key,value FROM settings').all()) o[r.key] = r.value; return o; }
function send(res, code, body, type = 'application/json; charset=utf-8') {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  res.writeHead(code, { 'Content-Type': type, 'Content-Length': buf.length, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin' });
  res.end(buf);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 3 * 1024 * 1024) { reject(new Error('body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('invalid json')); } });
    req.on('error', reject);
  });
}
/* session: exp.hmac */
function makeSession() {
  const exp = Date.now() + 7 * 24 * 3600 * 1000;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(String(exp)).digest('hex');
  return exp + '.' + sig;
}
function isAdmin(req) {
  const m = /(?:^|;\s*)tps_admin=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  const good = crypto.createHmac('sha256', SESSION_SECRET).update(String(exp)).digest('hex');
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
const loginAttempts = new Map();
function productRow(r) { return r; }
function publicProducts() {
  return db.prepare(`SELECT p.*, c.name_ar cat_ar, c.name_fr cat_fr, c.icon cat_icon FROM products p
    LEFT JOIN categories c ON c.id=p.category_id WHERE p.active=1 ORDER BY p.featured DESC, p.id DESC`).all();
}
function priceFor(p, qty) {
  return (p.wholesale_price > 0 && qty >= p.min_wholesale_qty)
    ? { unit: p.wholesale_price, type: 'wholesale' } : { unit: p.retail_price, type: 'retail' };
}

/* ---------------- API ---------------- */
async function api(req, res, url) {
  const p = url.pathname;
  const method = req.method;
  const admin = p.startsWith('/api/admin/') && p !== '/api/admin/login';
  if (admin && !isAdmin(req)) return send(res, 401, { error: 'unauthorized' });
  let body = {};
  if (method === 'POST' || method === 'PUT' || method === 'PATCH') body = await readBody(req);

  if (p === '/api/store' && method === 'GET')
    return send(res, 200, { settings: settings(), categories: db.prepare('SELECT * FROM categories ORDER BY sort,id').all(), products: publicProducts(), delivery_zones: db.prepare('SELECT * FROM delivery_zones WHERE active=1 ORDER BY id').all() });

  const pm = /^\/api\/products\/(\d+)$/.exec(p);
  if (pm && method === 'GET') {
    const prod = db.prepare('SELECT p.*,c.name_ar cat_ar,c.name_fr cat_fr,c.icon cat_icon FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.active=1').get(+pm[1]);
    if (!prod) return send(res, 404, { error: 'not found' });
    const related = db.prepare('SELECT * FROM products WHERE category_id=? AND id<>? AND active=1 LIMIT 4').all(prod.category_id, prod.id);
    return send(res, 200, { product: prod, related });
  }

  if (p === '/api/coupons/validate' && method === 'POST') {
    const c = db.prepare('SELECT * FROM coupons WHERE code=? AND active=1').get(str(body.code, 40).toUpperCase());
    if (!c) return send(res, 404, { error: 'invalid coupon' });
    return send(res, 200, { code: c.code, percent: c.percent });
  }

  if (p === '/api/orders' && method === 'POST') {
    const name = str(body.customer_name, 120), phone = str(body.phone, 30);
    if (!name || !/^[+0-9\s-]{8,20}$/.test(phone)) return send(res, 400, { error: 'name and valid phone required' });
    const items = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
    if (!items.length) return send(res, 400, { error: 'cart empty' });
    const lines = []; let subtotal = 0;
    for (const it of items) {
      const prod = db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(int(it.product_id));
      const qty = Math.max(1, Math.min(10000, int(it.qty, 1)));
      if (!prod) return send(res, 400, { error: 'unknown product ' + it.product_id });
      if (prod.stock < qty) return send(res, 400, { error: 'insufficient stock: ' + prod.name_ar });
      const pr = priceFor(prod, qty);
      subtotal += pr.unit * qty;
      lines.push({ prod, qty, unit: pr.unit, type: pr.type });
    }
    let discount = 0, couponCode = '';
    if (body.coupon_code) {
      const c = db.prepare('SELECT * FROM coupons WHERE code=? AND active=1').get(str(body.coupon_code, 40).toUpperCase());
      if (!c) return send(res, 400, { error: 'invalid coupon' });
      discount = Math.round(subtotal * c.percent / 100); couponCode = c.code;
    }
    const s = settings();
    const fulfillment = body.fulfillment === 'pickup' && s.pickup_enabled === '1' ? 'pickup' : 'delivery';
    let fee = 0, zoneId = null;
    if (fulfillment === 'delivery') {
      const zone = db.prepare('SELECT * FROM delivery_zones WHERE id=? AND active=1').get(int(body.delivery_zone_id));
      if (!zone) return send(res, 400, { error: 'delivery zone required' });
      zoneId = zone.id; fee = zone.fee;
      const threshold = int(s.free_delivery_threshold);
      if (threshold > 0 && subtotal - discount >= threshold) fee = 0;
    }
    const total = subtotal - discount + fee;
    const orderNumber = 'TPS-' + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
    const tx = db.prepare(`INSERT INTO orders(order_number,customer_name,phone,wilaya,commune,address,notes,payment,fulfillment,delivery_zone_id,delivery_fee,subtotal,discount,coupon_code,total)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const info = tx.run(orderNumber, name, phone, str(body.wilaya, 80), str(body.commune, 80), str(body.address, 300), str(body.notes, 500),
      body.payment === 'in_store' ? 'in_store' : 'cod', fulfillment, zoneId, fee, subtotal, discount, couponCode, total);
    const oid = Number(info.lastInsertRowid);
    const ii = db.prepare('INSERT INTO order_items(order_id,product_id,name,qty,unit_price,price_type) VALUES(?,?,?,?,?,?)');
    const dec = db.prepare('UPDATE products SET stock=stock-? WHERE id=?');
    for (const l of lines) { ii.run(oid, l.prod.id, l.prod.name_ar, l.qty, l.unit, l.type); dec.run(l.qty, l.prod.id); }
    db.prepare(`INSERT INTO customers(name,phone,wilaya,commune,address) VALUES(?,?,?,?,?)
      ON CONFLICT(phone) DO UPDATE SET name=excluded.name,wilaya=excluded.wilaya,commune=excluded.commune,address=excluded.address`)
      .run(name, phone, str(body.wilaya, 80), str(body.commune, 80), str(body.address, 300));
    return send(res, 201, { order_number: orderNumber, subtotal, discount, delivery_fee: fee, total });
  }

  /* ---- admin auth ---- */
  if (p === '/api/admin/login' && method === 'POST') {
    const ip = req.socket.remoteAddress || '?';
    const now = Date.now();
    const att = (loginAttempts.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
    if (att.length >= 10) return send(res, 429, { error: 'too many attempts' });
    const given = String(body.password || '');
    const ok = given.length === ADMIN_PASSWORD.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ADMIN_PASSWORD));
    if (!ok) { att.push(now); loginAttempts.set(ip, att); return send(res, 401, { error: 'wrong password' }); }
    res.setHeader('Set-Cookie', `tps_admin=${encodeURIComponent(makeSession())}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${7 * 24 * 3600}`);
    return send(res, 200, { ok: true });
  }
  if (p === '/api/admin/logout' && method === 'POST') {
    res.setHeader('Set-Cookie', 'tps_admin=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
    return send(res, 200, { ok: true });
  }
  if (p === '/api/admin/me' && method === 'GET') return send(res, 200, { admin: true });

  if (p === '/api/admin/stats' && method === 'GET') {
    const one = q => db.prepare(q).get();
    return send(res, 200, {
      total_sales: one("SELECT COALESCE(SUM(total),0) v FROM orders WHERE status<>'cancelled'").v,
      today_sales: one("SELECT COALESCE(SUM(total),0) v FROM orders WHERE status<>'cancelled' AND date(created_at)=date('now')").v,
      month_sales: one("SELECT COALESCE(SUM(total),0) v FROM orders WHERE status<>'cancelled' AND strftime('%Y-%m',created_at)=strftime('%Y-%m','now')").v,
      orders_count: one('SELECT COUNT(*) v FROM orders').v,
      pending: one("SELECT COUNT(*) v FROM orders WHERE status='pending'").v,
      products_count: one('SELECT COUNT(*) v FROM products').v,
      customers_count: one('SELECT COUNT(*) v FROM customers').v,
      best_sellers: db.prepare('SELECT name, SUM(qty) qty, SUM(qty*unit_price) revenue FROM order_items GROUP BY name ORDER BY qty DESC LIMIT 5').all(),
      low_stock: db.prepare('SELECT id,name_ar,stock FROM products WHERE stock<=? ORDER BY stock LIMIT 10').all(int(settings().low_stock_threshold, 5)),
    });
  }

  /* generic CRUD tables */
  const CRUD = {
    products: ['name_ar', 'name_fr', 'description_ar', 'description_fr', 'brand', 'sku', 'category_id', 'retail_price', 'wholesale_price', 'min_wholesale_qty', 'stock', 'specs', 'dimensions', 'image', 'featured', 'is_demo', 'active'],
    categories: ['name_ar', 'name_fr', 'icon', 'sort'],
    coupons: ['code', 'percent', 'active', 'note'],
    'delivery-zones': ['name_ar', 'name_fr', 'fee', 'active'],
  };
  const tableOf = { products: 'products', categories: 'categories', coupons: 'coupons', 'delivery-zones': 'delivery_zones' };
  const cm = /^\/api\/admin\/(products|categories|coupons|delivery-zones)(?:\/(\d+))?$/.exec(p);
  if (cm) {
    const table = tableOf[cm[1]], fields = CRUD[cm[1]], id = cm[2] ? +cm[2] : null;
    if (method === 'GET' && !id) return send(res, 200, db.prepare(`SELECT * FROM ${table} ORDER BY id DESC`).all());
    if (method === 'POST' && !id) {
      const vals = fields.map(f => body[f] === undefined ? null : body[f]);
      const info = db.prepare(`INSERT INTO ${table}(${fields.join(',')}) VALUES(${fields.map(() => '?').join(',')})`).run(...vals);
      return send(res, 201, { id: Number(info.lastInsertRowid) });
    }
    if ((method === 'PUT' || method === 'PATCH') && id) {
      const sets = fields.filter(f => body[f] !== undefined);
      if (!sets.length) return send(res, 400, { error: 'nothing to update' });
      db.prepare(`UPDATE ${table} SET ${sets.map(f => f + '=?').join(',')} WHERE id=?`).run(...sets.map(f => body[f]), id);
      return send(res, 200, { ok: true });
    }
    if (method === 'DELETE' && id) { db.prepare(`DELETE FROM ${table} WHERE id=?`).run(id); return send(res, 200, { ok: true }); }
  }

  if (p === '/api/admin/orders' && method === 'GET')
    return send(res, 200, db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 500').all());
  const om = /^\/api\/admin\/orders\/(\d+)$/.exec(p);
  if (om && method === 'GET') {
    const order = db.prepare('SELECT * FROM orders WHERE id=?').get(+om[1]);
    if (!order) return send(res, 404, { error: 'not found' });
    order.items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(order.id);
    return send(res, 200, order);
  }
  if (om && method === 'PATCH') {
    const allowed = ['pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'];
    if (!allowed.includes(body.status)) return send(res, 400, { error: 'bad status' });
    db.prepare('UPDATE orders SET status=? WHERE id=?').run(body.status, +om[1]);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/admin/customers' && method === 'GET')
    return send(res, 200, db.prepare('SELECT * FROM customers ORDER BY id DESC').all());
  const cum = /^\/api\/admin\/customers\/(\d+)$/.exec(p);
  if (cum && method === 'PATCH') {
    db.prepare('UPDATE customers SET is_professional=?, discount_percent=? WHERE id=?')
      .run(body.is_professional ? 1 : 0, Math.max(0, Math.min(90, int(body.discount_percent))), +cum[1]);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/admin/settings' && method === 'GET') return send(res, 200, settings());
  if (p === '/api/admin/settings' && method === 'PUT') {
    const up = db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    for (const [k, v] of Object.entries(body)) if (/^[a-z_]{2,40}$/.test(k)) up.run(k, str(v, 500));
    return send(res, 200, settings());
  }

  if (p === '/api/admin/upload' && method === 'POST') {
    const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ''));
    if (!m) return send(res, 400, { error: 'only png/jpeg/webp data URL' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 2 * 1024 * 1024) return send(res, 400, { error: 'image > 2MB' });
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const name = crypto.randomBytes(8).toString('hex') + '.' + ext;
    fs.writeFileSync(path.join(UPLOADS, name), buf);
    return send(res, 201, { url: '/uploads/' + name });
  }

  return send(res, 404, { error: 'not found' });
}

/* ---------------- SEO + static ---------------- */
function sitemap(req) {
  const base = SITE_URL || ('http://' + (req.headers.host || 'localhost'));
  const urls = ['/', '/#shop', '/#contact'];
  for (const pr of publicProducts()) urls.push('/#product/' + pr.id);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    urls.map(u => `<url><loc>${esc(base + u)}</loc></url>`).join('') + '</urlset>';
}
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
function serveStatic(req, res, url) {
  if (url.pathname === '/sitemap.xml') return send(res, 200, sitemap(req), 'application/xml; charset=utf-8');
  if (url.pathname === '/robots.txt') {
    const base = SITE_URL || ('http://' + (req.headers.host || 'localhost'));
    return send(res, 200, `User-agent: *\nAllow: /\nDisallow: /api/admin/\nSitemap: ${base}/sitemap.xml\n`, 'text/plain; charset=utf-8');
  }
  let file;
  if (url.pathname.startsWith('/uploads/')) file = path.join(UPLOADS, path.basename(url.pathname));
  else file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
  const safeRoot = url.pathname.startsWith('/uploads/') ? UPLOADS : PUBLIC;
  if (url.pathname === '/logo.jpg' && !fs.existsSync(file) && fs.existsSync(path.join(ROOT, 'logo.jpg'))) file = path.join(ROOT, 'logo.jpg');
  else if (!file.startsWith(safeRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    if (!path.extname(url.pathname)) file = path.join(PUBLIC, 'index.html'); // SPA fallback
    else return send(res, 404, { error: 'not found' });
  }
  send(res, 200, fs.readFileSync(file), MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: 'server error' });
  }
});
server.listen(PORT, () => console.log(`TPS store running on http://localhost:${PORT}  (admin password from ADMIN_PASSWORD env)`));
