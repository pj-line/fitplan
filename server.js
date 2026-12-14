'use strict';

/* ==========================================================
   FitPlan — backend (Node 18+, ไม่มี dependency)
   รัน:  node server.js   แล้วเปิด http://localhost:3000

   Endpoints:
     GET  /api/health          -> สถานะเซิร์ฟเวอร์ + ตั้งค่า Gemini แล้วหรือยัง
     GET  /api/search?q=...    -> ค้นหาสินค้าอาหารจาก cpknowwhatyoueat.com
     GET  /api/image?url=...   -> proxy รูปสินค้า (allowlist host)
     POST /api/vision          -> วิเคราะห์รูปอาหารด้วย Gemini -> kcal/protein

   การตั้งค่า (ลำดับความสำคัญ: env > config.json > default)
     GEMINI_API_KEY   — API key จาก https://aistudio.google.com/apikey
     GEMINI_MODEL     — ชื่อรุ่น Gemini (default: gemini-3.5-flash)
   หรือสร้างไฟล์ config.json (ดู config.example.json)
   ========================================================== */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = Number(process.env.PORT) || 3000;
const DIR = __dirname;

/* ---------------- config ---------------- */
function loadConfig() {
  const cfg = { GEMINI_API_KEY: '', GEMINI_MODEL: 'gemini-3.5-flash' };
  try {
    const raw = fs.readFileSync(path.join(DIR, 'config.json'), 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') Object.assign(cfg, parsed);
  } catch (err) {
    /* ไม่มี config.json ก็ใช้ env/default ได้ */
  }
  if (process.env.GEMINI_API_KEY) cfg.GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  if (process.env.GEMINI_MODEL) cfg.GEMINI_MODEL = process.env.GEMINI_MODEL;
  return cfg;
}
let config = loadConfig();

/* ---------------- helpers ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/plain; charset=utf-8',
};

function send(res, code, body, headers) {
  res.writeHead(code, headers || { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}
function json(res, code, obj) {
  send(res, code, JSON.stringify(obj), {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  });
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('request too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function fetchWithTimeout(url, options, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || 20000);
  return fetch(url, Object.assign({}, options, { signal: ctrl.signal })).finally(() =>
    clearTimeout(t)
  );
}

function decodeHtml(s) {
  return String(s)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

/* ---------------- static files ---------------- */
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/') rel = '/index.html';
  const filePath = path.normalize(path.join(DIR, rel));
  if (!filePath.startsWith(DIR + path.sep) && filePath !== path.join(DIR, 'index.html')) {
    send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      send(res, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    send(res, 200, data, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  });
}

/* ---------------- CP search (scrape SSR HTML) ---------------- */
const CP_SEARCH = 'https://www.cpknowwhatyoueat.com/search';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function parseCpSearch(html) {
  const items = [];
  const blocks = html.split('product-item-thumb');
  blocks.shift(); // ส่วนหัวก่อน card แรก
  for (const block of blocks) {
    const link = block.match(/href="https:\/\/www\.cpknowwhatyoueat\.com\/product\/(\d+)"/);
    const img = block.match(/background-image: url\('([^']+)'\)/);
    const name = block.match(/<span class="d-block h-40px">([\s\S]*?)<\/span>/);
    if (!link || !img || !name) continue;
    const cat = block.match(/<a href="[^"]*search\?meatTypeId[^"]*"[^>]*>\s*([^<]+?)\s*<\/a>/);
    const weight = block.match(/<div class="text-grey-3">([^<]+)<\/div>/);
    const nameText = decodeHtml(name[1].replace(/<[^>]*>/g, '')).trim();
    if (!nameText) continue;
    items.push({
      id: link[1],
      name: nameText,
      image: img[1],
      category: cat ? decodeHtml(cat[1].trim()) : '',
      weight: weight ? weight[1].trim() : '',
      url: 'https://www.cpknowwhatyoueat.com/product/' + link[1],
    });
  }
  return items;
}

const searchCache = new Map();
async function cpSearch(q) {
  const key = q.trim().toLowerCase();
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.ts < 10 * 60 * 1000) return hit.items;

  const u = CP_SEARCH + '?keyword=' + encodeURIComponent(q.trim());
  const resp = await fetchWithTimeout(
    u,
    { headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'th' } },
    15000
  );
  if (!resp.ok) throw new Error('CP ตอบกลับ ' + resp.status);
  const html = await resp.text();
  const items = parseCpSearch(html);
  searchCache.set(key, { items, ts: Date.now() });
  return items;
}

/* ---------------- image proxy ---------------- */
const IMG_HOSTS = new Set([
  'cdn-app.cp-cmpd.com',
  'cdn-app.cp-brandsite.com',
  'storage.googleapis.com',
  'www.cpknowwhatyoueat.com',
]);

const imgCache = new Map();
async function proxyImage(rawUrl) {
  let u;
  try {
    u = new URL(rawUrl);
  } catch (err) {
    throw new Error('URL ไม่ถูกต้อง');
  }
  if (!IMG_HOSTS.has(u.hostname)) throw new Error('ไม่อนุญาต host นี้');

  const hit = imgCache.get(u.href);
  if (hit && Date.now() - hit.ts < 30 * 60 * 1000) return hit;

  const resp = await fetchWithTimeout(
    u.href,
    { headers: { 'User-Agent': UA, Accept: 'image/*' } },
    15000
  );
  if (!resp.ok) throw new Error('โหลดรูปไม่สำเร็จ ' + resp.status);
  const buf = Buffer.from(await resp.arrayBuffer());
  const entry = {
    buf,
    mime: resp.headers.get('content-type') || 'image/jpeg',
    ts: Date.now(),
  };
  imgCache.set(u.href, entry);
  return entry;
}

/* ---------------- Gemini vision ---------------- */
const VISION_PROMPT =
  'ดูรูปอาหารนี้ แล้วประมาณคุณค่าทางโภชนาการ ตอบเป็น JSON ล้วนเท่านั้น ไม่มีข้อความอื่น ในรูปแบบ:\n' +
  '{"name":"ชื่ออาหารภาษาไทย","kcal":จำนวนแคลอรี่รวมทั้งจานหรือทั้งมื้อที่เห็น,"protein":โปรตีนรวมเป็นกรัม}\n' +
  'kcal เป็นตัวเลขเต็ม (ถ้าเป็นหลายอย่างให้รวมทั้งมื้อ) protein เป็นตัวเลขเต็มเช่นกัน';

const NUTRITION_PROMPT =
  'ให้ประมาณคุณค่าทางโภชนาการของอาหารที่ชื่อว่า "{q}" ตอบเป็น JSON ล้วนเท่านั้น ไม่มีข้อความอื่น ในรูปแบบ:\n' +
  '{"kcal":แคลอรี่ต่อ 1 หน่วยบริโภคหรือ 1 จาน,"protein":โปรตีนกรัม,"fat":ไขมันกรัม,"carbs":คาร์โบไฮเดรตกรัม}\n' +
  'ให้เป็นตัวเลขเต็ม ถ้าไม่แน่ใจให้ประมาณอย่างสมเหตุสมผล';

function safeJson(text) {
  if (!text) return null;
  const s = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/,'').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch (err) {
    return null;
  }
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

async function analyzeImage(imageB64, mime) {
  if (!config.GEMINI_API_KEY) {
    const e = new Error('ยังไม่ได้ตั้ง GEMINI_API_KEY (สร้าง config.json หรือตั้ง env)');
    e.code = 'no_key';
    throw e;
  }
  const model = config.GEMINI_MODEL || 'gemini-3.5-flash';
  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) +
    ':generateContent?key=' +
    encodeURIComponent(config.GEMINI_API_KEY);

  const payload = {
    contents: [
      {
        parts: [
          { text: VISION_PROMPT },
          { inline_data: { mime_type: mime || 'image/jpeg', data: imageB64 } },
        ],
      },
    ],
    generationConfig: { response_mime_type: 'application/json', temperature: 0.2 },
  };

  const resp = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    30000
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const e = new Error((data && data.error && data.error.message) || 'Gemini ตอบกลับ ' + resp.status);
    e.status = resp.status;
    throw e;
  }
  const text = (data.candidates || [])
    .map((c) => (c.content && c.content.parts ? c.content.parts.map((p) => p.text || '').join('') : ''))
    .join('');
  const parsed = safeJson(text);
  if (!parsed) throw new Error('AI ตอบกลับในรูปแบบที่อ่านไม่ได้ ลองใหม่');

  return {
    name: String(parsed.name || 'อาหาร').slice(0, 60),
    kcal: clamp(Math.round(Number(parsed.kcal) || 0), 1, 5000),
    protein: clamp(Math.round(Number(parsed.protein) || 0), 0, 300),
  };
}

async function lookupNutrition(q) {
  if (!config.GEMINI_API_KEY) {
    const e = new Error('ยังไม่ได้ตั้ง GEMINI_API_KEY (สร้าง config.json หรือตั้ง env)');
    e.code = 'no_key';
    throw e;
  }
  const model = config.GEMINI_MODEL || 'gemini-3.5-flash';
  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) +
    ':generateContent?key=' +
    encodeURIComponent(config.GEMINI_API_KEY);

  const payload = {
    contents: [{ parts: [{ text: NUTRITION_PROMPT.replace('{q}', q) }] }],
    generationConfig: { response_mime_type: 'application/json', temperature: 0.2 },
  };

  const resp = await fetchWithTimeout(
    endpoint,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) },
    20000
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const e = new Error((data && data.error && data.error.message) || 'Gemini ตอบกลับ ' + resp.status);
    e.status = resp.status;
    throw e;
  }
  const text = (data.candidates || [])
    .map((c) => (c.content && c.content.parts ? c.content.parts.map((p) => p.text || '').join('') : ''))
    .join('');
  const parsed = safeJson(text);
  if (!parsed) throw new Error('AI ตอบกลับในรูปแบบที่อ่านไม่ได้ ลองใหม่');

  return {
    kcal: clamp(Math.round(Number(parsed.kcal) || 0), 1, 5000),
    protein: clamp(Math.round(Number(parsed.protein) || 0), 0, 300),
    fat: clamp(Math.round(Number(parsed.fat) || 0), 0, 300),
    carbs: clamp(Math.round(Number(parsed.carbs) || 0), 0, 500),
  };
}

/* ---------------- router ---------------- */
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');

  // CORS สำหรับเปิดแบบ file:// แล้วเรียก API นี้ตรง ๆ
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    if (req.method === 'GET' && u.pathname === '/api/health') {
      json(res, 200, {
        ok: true,
        geminiConfigured: Boolean(config.GEMINI_API_KEY),
        geminiModel: config.GEMINI_MODEL || 'gemini-3.5-flash',
      });
      return;
    }

    if (req.method === 'GET' && u.pathname === '/api/search') {
      const q = (u.searchParams.get('q') || '').trim();
      if (!q) return json(res, 400, { error: 'missing_query' });
      const items = await cpSearch(q);
      json(res, 200, { items });
      return;
    }

    if (req.method === 'GET' && u.pathname === '/api/nutrition') {
      const q = (u.searchParams.get('q') || '').trim();
      if (!q) return json(res, 400, { error: 'missing_query' });
      const result = await lookupNutrition(q);
      json(res, 200, result);
      return;
    }

    if (req.method === 'GET' && u.pathname === '/api/image') {
      const url = u.searchParams.get('url');
      if (!url) return json(res, 400, { error: 'missing_url' });
      const entry = await proxyImage(url);
      send(res, 200, entry.buf, { 'Content-Type': entry.mime, 'Cache-Control': 'public, max-age=1800' });
      return;
    }

    if (req.method === 'POST' && u.pathname === '/api/vision') {
      const body = JSON.parse((await readBody(req, 20 * 1024 * 1024)).toString('utf8') || '{}');
      if (!body.image) return json(res, 400, { error: 'no_image' });
      const result = await analyzeImage(String(body.image), body.mime || 'image/jpeg');
      json(res, 200, result);
      return;
    }

    // static (เฉพาะ GET)
    if (req.method === 'GET') {
      serveStatic(req, res, u.pathname);
      return;
    }

    json(res, 404, { error: 'not_found' });
  } catch (err) {
    console.error('[FitPlan] error:', err.message);
    if (err.code === 'no_key') return json(res, 400, { error: 'no_key', message: err.message });
    if (err.status) return json(res, err.status, { error: 'upstream', message: err.message });
    json(res, 500, { error: 'server', message: err.message || 'เกิดข้อผิดพลาด' });
  }
});

server.listen(PORT, () => {
  console.log('');
  console.log('  FitPlan backend กำลังทำงาน');
  console.log('  → เปิดเบราว์เซอร์ที่  http://localhost:' + PORT);
  console.log('  → Gemini key:  ' + (config.GEMINI_API_KEY ? 'พร้อมใช้งาน ✓' : 'ยังไม่ได้ตั้งค่า ✗ (สร้าง config.json)'));
  console.log('  → Gemini model: ' + (config.GEMINI_MODEL || 'gemini-3.5-flash'));
  console.log('');
});
