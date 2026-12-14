'use strict';

/* ==========================================================
   FitPlan — mobile-first weight-loss planner
   Vanilla JS + localStorage
   ========================================================== */

const STORE_KEY = 'fitplan.v2';
const LEGACY_KEY = 'fitplan.v1';

const ACTIVITY = [
  { id: 'sed', label: 'นั่งทำงาน ไม่ค่อยขยับ', factor: 1.2 },
  { id: 'light', label: 'ออกกำลังกายเบา 1–3 วัน/สัปดาห์', factor: 1.375 },
  { id: 'mod', label: 'ออกกำลังกายปานกลาง 3–5 วัน/สัปดาห์', factor: 1.55 },
  { id: 'high', label: 'ออกกำลังกายหนัก 6–7 วัน/สัปดาห์', factor: 1.725 },
  { id: 'extra', label: 'หนักมาก / งานใช้แรง', factor: 1.9 },
];

const MEALS = [
  { id: 'breakfast', label: 'เช้า', ratio: 0.25 },
  { id: 'lunch', label: 'กลางวัน', ratio: 0.35 },
  { id: 'dinner', label: 'เย็น', ratio: 0.3 },
  { id: 'snack', label: 'ว่าง', ratio: 0.1 },
];

/* เมนูสุขภาพที่หาได้ใน 7-Eleven — ภาพจากเว็บไซต์ 7-Eleven / AllOnline
   แคลอรี่ โปรตีน และราคาเป็นค่าประมาณต่อ 1 หน่วย */
const RECS = {
  breakfast: [
    { name: 'โยเกิร์ตกรีกธรรมชาติ (เมจิ)', kcal: 90, protein: 9, price: 35, image: 'images/bf-yogurt-greek.jpg' },
    { name: 'นมจืด 225 มล. (โฟร์โมสต์)', kcal: 130, protein: 7, price: 15, image: 'images/bf-milk-225.jpg' },
    { name: 'ไข่ต้ม 2 ฟอง', kcal: 140, protein: 12, price: 20, image: 'images/bf-eggs.jpg' },
    { name: 'ข้าวญี่ปุ่นผัดกระเทียม', kcal: 250, protein: 6, price: 25, image: 'images/bf-garlic-rice.jpg' },
    { name: 'ไส้กรอกอกไก่', kcal: 90, protein: 12, price: 30, image: 'images/bf-chicken-sausage.jpg' },
  ],
  lunch: [
    {
      name: 'ข้าวไรซ์เบอร์รี่ อกไก่ย่างสมุนไพร + น้ำจิ้มซีฟู้ด',
      kcal: 260,
      protein: 22,
      price: 49,
      image: 'images/lunch-riceberry-chicken.jpg',
    },
    {
      name: 'ข้าวหอมมะลิผสมไรซ์เบอร์รี่ยำอกไก่ย่าง',
      kcal: 300,
      protein: 20,
      price: 49,
      image: 'images/lunch-riceberry-yum.jpg',
    },
    { name: 'ข้าวผัดปลาสลิด', kcal: 380, protein: 18, price: 45, image: 'images/lunch-fried-fish.jpg' },
    {
      name: 'ข้าวหมูกระเทียมไข่ดาว (อีซี่โก)',
      kcal: 450,
      protein: 18,
      price: 39,
      image: 'images/lunch-garlic-pork.jpg',
    },
    { name: 'ข้าวปลาผัดพริกสด', kcal: 350, protein: 20, price: 45, image: 'images/lunch-fish-chili.jpg' },
  ],
  dinner: [
    { name: 'ต้มข่าไก่', kcal: 180, protein: 14, price: 40, image: 'images/dinner-tomkha.jpg' },
    { name: 'แกงเขียวหวานลูกชิ้นปลา', kcal: 220, protein: 15, price: 45, image: 'images/dinner-green-curry.jpg' },
    { name: 'ปลาผัดขึ้นฉ่าย', kcal: 200, protein: 20, price: 45, image: 'images/dinner-fish-celery.jpg' },
    { name: 'สุกี้ไก่ขลุกขลิก (อีซี่ช้อยส์)', kcal: 280, protein: 20, price: 55, image: 'images/dinner-suki.jpg' },
    {
      name: 'แกงเหลืองปลายอดมะพร้าว',
      kcal: 250,
      protein: 16,
      price: 45,
      image: 'images/dinner-yellow-curry.jpg',
    },
  ],
  snack: [
    { name: 'กล้วยไข่มะพร้าวอ่อน', kcal: 180, protein: 2, price: 25, image: 'images/snack-banana.jpg' },
    { name: 'ขนมจีบไก่', kcal: 120, protein: 6, price: 19, image: 'images/snack-dumpling.jpg' },
    { name: 'แฮมอกไก่', kcal: 60, protein: 10, price: 30, image: 'images/snack-ham.jpg' },
    { name: 'โยเกิร์ตกรีก 0% (ดัชชี่)', kcal: 80, protein: 8, price: 35, image: 'images/snack-greek-0.jpg' },
  ],
};

/* ---------------- 3 ชุดเมนูแนวทาง (เช้า/กลางวัน/เย็น/ว่าง) ----------------
   ใช้รายการจาก RECS ด้านบนเป็นแหล่งข้อมูลเดียว (แคล/โปรตีน/ภาพ ไม่ซ้ำซ้อน)
   แคลอรี่ต่อมื้อเทียบกับเป้าหมายรายวันของแอป: เช้า 25% · กลางวัน 35% · เย็น 30% · ว่าง 10% */
const RECS_INDEX = {};
Object.keys(RECS).forEach((meal) =>
  RECS[meal].forEach((r) => {
    RECS_INDEX[r.name] = r;
  })
);

const MEAL_SETS = [
  {
    id: 'balanced',
    name: 'สมดุล',
    note: 'ครบหมู่ กินง่าย ใกล้เป้าหมายรายวัน — เหมาะเริ่มต้น',
    meals: {
      breakfast: ['ไข่ต้ม 2 ฟอง', 'นมจืด 225 มล. (โฟร์โมสต์)', 'โยเกิร์ตกรีกธรรมชาติ (เมจิ)'],
      lunch: ['ข้าวไรซ์เบอร์รี่ อกไก่ย่างสมุนไพร + น้ำจิ้มซีฟู้ด', 'ไส้กรอกอกไก่', 'ขนมจีบไก่'],
      dinner: ['ปลาผัดขึ้นฉ่าย', 'ข้าวญี่ปุ่นผัดกระเทียม'],
      snack: ['โยเกิร์ตกรีก 0% (ดัชชี่)', 'แฮมอกไก่'],
    },
  },
  {
    id: 'protein',
    name: 'โปรตีนสูง',
    note: 'เน้นโปรตีนสูง ช่วยอิ่มนานและรักษากล้ามเนื้อระหว่างลดน้ำหนัก',
    meals: {
      breakfast: ['ไข่ต้ม 2 ฟอง', 'ไส้กรอกอกไก่', 'นมจืด 225 มล. (โฟร์โมสต์)'],
      lunch: ['ข้าวหอมมะลิผสมไรซ์เบอร์รี่ยำอกไก่ย่าง', 'ปลาผัดขึ้นฉ่าย'],
      dinner: ['สุกี้ไก่ขลุกขลิก (อีซี่ช้อยส์)', 'ไข่ต้ม 2 ฟอง'],
      snack: ['แฮมอกไก่', 'โยเกิร์ตกรีกธรรมชาติ (เมจิ)'],
    },
  },
  {
    id: 'light',
    name: 'เบา ประหยัด',
    note: 'แคลอรี่ต่ำ งบสบาย — เหมาะวันที่อยากเผื่อแคลไว้ หรือเผลอกินหนักมา',
    meals: {
      breakfast: ['โยเกิร์ตกรีกธรรมชาติ (เมจิ)', 'กล้วยไข่มะพร้าวอ่อน'],
      lunch: ['ข้าวผัดปลาสลิด', 'ไส้กรอกอกไก่'],
      dinner: ['ต้มข่าไก่', 'แกงเขียวหวานลูกชิ้นปลา'],
      snack: ['ขนมจีบไก่'],
    },
  },
];

function mealSetById(id) {
  return MEAL_SETS.find((s) => s.id === id) || MEAL_SETS[0];
}
function recByName(name) {
  return RECS_INDEX[name] || { name, kcal: 0, protein: 0 };
}
function mealSetItems(set) {
  const out = {};
  MEALS.forEach((m) => {
    out[m.id] = (set.meals[m.id] || []).map(recByName);
  });
  return out;
}
function mealSetTotals(set) {
  const items = mealSetItems(set);
  const byMeal = {};
  let kcal = 0;
  let protein = 0;
  let count = 0;
  MEALS.forEach((m) => {
    const mealKcal = sum(items[m.id], 'kcal');
    const mealProtein = sum(items[m.id], 'protein');
    byMeal[m.id] = { items: items[m.id], kcal: mealKcal, protein: mealProtein };
    kcal += mealKcal;
    protein += mealProtein;
    count += items[m.id].length;
  });
  return { items, byMeal, kcal, protein, count };
}

const CARDIO_PRESETS = [
  { name: 'เดินเร็ว', met: 4.3 },
  { name: 'วิ่ง 8 กม./ชม.', met: 8.3 },
  { name: 'วิ่ง 10 กม./ชม.', met: 9.8 },
  { name: 'ปั่นจักรยาน', met: 6.8 },
  { name: 'ว่ายน้ำ', met: 7.0 },
  { name: 'กระโดดเชือก', met: 11.0 },
  { name: 'แอโรบิก / เต้น', met: 7.3 },
  { name: 'HIIT', met: 8.0 },
  { name: 'ยกน้ำหนัก', met: 5.0 },
  { name: 'โยคะ', met: 2.5 },
  { name: 'ฟุตบอล', met: 7.0 },
  { name: 'แบดมินตัน', met: 5.5 },
];

const CARDIO_CHIPS = [
  { name: 'เดินเร็ว', minutes: 30 },
  { name: 'วิ่ง 8 กม./ชม.', minutes: 30 },
  { name: 'ปั่นจักรยาน', minutes: 40 },
  { name: 'ว่ายน้ำ', minutes: 30 },
];

const TABS = ['today', 'food', 'cardio', 'plan', 'profile'];

/* ตรวจว่าบราวเซอร์อนุญาตให้จำข้อมูลหรือไม่ (file:// บางเครื่องอาจปิดไว้) */
const storage = (() => {
  try {
    const probe = '__fitplan_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch (err) {
    console.warn('เบราว์เซอร์นี้ไม่ให้ใช้ localStorage', err);
    return null;
  }
})();

/* ---------------- utils ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const sum = (arr, key) => arr.reduce((s, x) => s + (Number(x[key]) || 0), 0);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');

function uid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}
function toISO(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function fromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function todayISO() {
  return toISO(new Date());
}
function addDays(iso, delta) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + delta);
  return toISO(d);
}
function shortDate(iso) {
  return fromISO(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}
function longDate(iso) {
  return fromISO(iso).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' });
}
function weekdayShort(iso) {
  return fromISO(iso).toLocaleDateString('th-TH', { weekday: 'short' });
}
function mealById(id) {
  return MEALS.find((m) => m.id === id) || MEALS[0];
}
function mealForNow() {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 17) return 'snack';
  if (h < 21) return 'dinner';
  return 'snack';
}
function initials(name) {
  const s = String(name || '').trim();
  return s ? s.charAt(0).toUpperCase() : '?';
}

/* ---------------- state ---------------- */
function freshState() {
  return {
    profile: {
      name: '',
      sex: 'female',
      age: 30,
      height: 165,
      weight: 70,
      activity: 'light',
      goalWeight: 62,
      weeks: 16,
      startWeight: 70,
      createdAt: 0,
    },
    logs: {},
    ui: { onboarded: false, lastTab: 'today', lastDate: '', mealSet: 'balanced' },
  };
}

function sanitizeLogs(logs) {
  const out = {};
  if (!logs || typeof logs !== 'object') return out;
  for (const [date, log] of Object.entries(logs)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !log || typeof log !== 'object') continue;
    const food = (Array.isArray(log.food) ? log.food : [])
      .filter((f) => f && typeof f.name === 'string' && f.name.trim())
      .map((f, idx) => ({
        id: String(f.id || uid()),
        name: String(f.name).slice(0, 60),
        kcal: clamp(Math.round(Number(f.kcal) || 0), 1, 5000),
        protein: clamp(Math.round(Number(f.protein) || 0), 0, 300),
        meal: MEALS.some((m) => m.id === f.meal) ? f.meal : MEALS[idx]?.id || 'snack',
      }));
    const cardio = (Array.isArray(log.cardio) ? log.cardio : [])
      .filter((c) => c && typeof c.name === 'string' && c.name.trim())
      .map((c) => {
        const item = {
          id: String(c.id || uid()),
          name: String(c.name).slice(0, 60),
          met: clamp(Number(c.met) || 5, 1, 20),
          minutes: clamp(Math.round(Number(c.minutes) || 0), 1, 300),
          kcal: clamp(Math.round(Number(c.kcal) || 0), 1, 3000),
        };
        if (typeof c.detail === 'string' && c.detail.trim()) item.detail = c.detail.trim().slice(0, 80);
        if (Number(c.distance) > 0) item.distance = clamp(Number(c.distance), 0, 300);
        if (Number(c.sets) > 0) item.sets = clamp(Math.round(Number(c.sets)), 1, 999);
        if (Array.isArray(c.route)) {
          const route = c.route
            .filter(
              (p) =>
                Array.isArray(p) &&
                Number.isFinite(Number(p[0])) &&
                Number.isFinite(Number(p[1])) &&
                Math.abs(Number(p[0])) <= 90 &&
                Math.abs(Number(p[1])) <= 180
            )
            .slice(0, 200)
            .map((p) => [Math.round(Number(p[0]) * 1e5) / 1e5, Math.round(Number(p[1]) * 1e5) / 1e5]);
          if (route.length > 1) item.route = route;
        }
        return item;
      });
    const entry = { food, cardio };
    const w = Number(log.weight);
    if (w > 0) entry.weight = clamp(w, 20, 400);
    if (food.length || cardio.length || entry.weight) out[date] = entry;
  }
  return out;
}

function normalizeProfile(raw, fallbackWeight) {
  const p = raw || {};
  const weight = clamp(Number(p.weight) || fallbackWeight || 70, 20, 400);
  return {
    name: String(p.name || 'คุณ').trim().slice(0, 20) || 'คุณ',
    sex: p.sex === 'male' ? 'male' : 'female',
    age: clamp(Math.round(Number(p.age) || 30), 10, 100),
    height: clamp(Number(p.height) || 165, 100, 250),
    weight,
    activity: ACTIVITY.some((a) => a.id === p.activity) ? p.activity : 'light',
    goalWeight: clamp(Number(p.goalWeight) || 62, 20, 400),
    weeks: clamp(Math.round(Number(p.weeks) || 16), 1, 104),
    startWeight: clamp(Number(p.startWeight) || weight, 20, 400),
    createdAt: Number(p.createdAt) || Date.now(),
  };
}

function migrateLegacy(raw) {
  return {
    profile: normalizeProfile(raw && raw.profile),
    logs: sanitizeLogs(raw && raw.logs),
    ui: { onboarded: true, lastTab: 'today', lastDate: todayISO() },
  };
}

function loadState() {
  if (!storage) return freshState();

  try {
    const raw = storage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.profile) {
        return {
          profile: { ...freshState().profile, ...parsed.profile },
          logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : {},
          ui: { ...freshState().ui, ...(parsed.ui || {}) },
        };
      }
    }
  } catch (err) {
    console.warn('อ่านข้อมูลไม่สำเร็จ', err);
  }

  try {
    const legacy = storage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = migrateLegacy(JSON.parse(legacy));
      storage.setItem(STORE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch (err) {
    console.warn('ย้ายข้อมูลเดิมไม่สำเร็จ', err);
  }

  return freshState();
}

function saveState() {
  if (!storage) return;
  try {
    storage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('บันทึกข้อมูลไม่สำเร็จ', err);
  }
}

function normalizeImported(raw) {
  if (!raw || typeof raw !== 'object' || !raw.profile || typeof raw.profile !== 'object') return null;
  if (!(Number(raw.profile.weight) > 0) || !(Number(raw.profile.height) > 0)) return null;
  return {
    profile: normalizeProfile(raw.profile),
    logs: sanitizeLogs(raw.logs),
    ui: { onboarded: true, lastTab: 'today', lastDate: todayISO() },
  };
}

let state = loadState();
let currentTab = TABS.includes(state.ui.lastTab) ? state.ui.lastTab : 'today';
let selectedDate = todayISO();
let selectedMeal = mealForNow();
let toastTimer = null;
let searchResults = [];

function readLog(date) {
  const l = state.logs[date];
  if (!l) return { food: [], cardio: [], weight: null };
  const food = (Array.isArray(l.food) ? l.food : []).map((f, idx) => ({
    ...f,
    meal: MEALS.some((m) => m.id === f.meal) ? f.meal : MEALS[idx]?.id || 'snack',
  }));
  const cardio = Array.isArray(l.cardio) ? l.cardio : [];
  return { food, cardio, weight: Number(l.weight) || null };
}

function ensureLog(date) {
  if (!state.logs[date]) state.logs[date] = { food: [], cardio: [] };
  const l = state.logs[date];
  if (!Array.isArray(l.food)) l.food = [];
  if (!Array.isArray(l.cardio)) l.cardio = [];
  return l;
}

/* ---------------- calculations ---------------- */
function calcBurn(met, minutes, weight) {
  return Math.round(((met * 3.5 * weight) / 200) * minutes);
}

function bmiCategory(bmi) {
  if (!bmi) return { label: '—', tone: 'muted' };
  if (bmi < 18.5) return { label: 'น้ำหนักน้อย', tone: 'warn' };
  if (bmi < 23) return { label: 'ปกติ', tone: 'ok' };
  if (bmi < 25) return { label: 'น้ำหนักเกิน', tone: 'warn' };
  if (bmi < 30) return { label: 'อ้วนระดับ 1', tone: 'bad' };
  return { label: 'อ้วนระดับ 2', tone: 'bad' };
}

function calcPlan(p) {
  if (!(p.weight > 0 && p.height > 0 && p.age > 0 && p.goalWeight > 0)) return { ok: false };

  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  const activity = ACTIVITY.find((a) => a.id === p.activity) || ACTIVITY[1];
  const tdee = bmr * activity.factor;
  const bmi = p.weight / Math.pow(p.height / 100, 2);
  const diff = p.weight - p.goalWeight;

  let mode = 'maintain';
  if (diff > 0.05) mode = 'lose';
  else if (diff < -0.05) mode = 'gain';

  let target = tdee;
  let capped = false;
  let floor = 0;
  let weeklyChange = 0;
  const weeks = p.weeks > 0 ? p.weeks : 0;

  if (mode !== 'maintain' && weeks > 0) {
    const perDay = (Math.abs(diff) * 7700) / (weeks * 7);
    if (mode === 'lose') {
      target = tdee - perDay;
      floor = p.sex === 'male' ? 1500 : 1200;
      if (target < floor) {
        capped = true;
        target = Math.min(floor, tdee);
      }
      weeklyChange = ((tdee - target) * 7) / 7700;
    } else {
      target = tdee + perDay;
      weeklyChange = -((target - tdee) * 7) / 7700;
    }
  }

  const perWeek = Math.abs(weeklyChange);
  const absDiff = Math.abs(diff);

  return {
    ok: true,
    bmr,
    tdee,
    bmi,
    bmiCat: bmiCategory(bmi),
    mode,
    diff: absDiff,
    target: Math.round(target),
    weeklyChange,
    perWeek,
    weeksNeeded: perWeek > 0.0001 ? Math.max(1, Math.round(absDiff / perWeek)) : 0,
    ratePct: p.weight > 0 ? (perWeek / p.weight) * 100 : 0,
    capped,
    floor,
  };
}

function getPlan() {
  return calcPlan(state.profile);
}

function dayTotals(date) {
  const log = readLog(date);
  const byMeal = {};
  MEALS.forEach((m) => {
    const items = log.food.filter((f) => f.meal === m.id);
    byMeal[m.id] = { items, kcal: sum(items, 'kcal'), protein: sum(items, 'protein') };
  });
  const intake = sum(log.food, 'kcal');
  const burned = sum(log.cardio, 'kcal');
  return {
    log,
    intake,
    protein: sum(log.food, 'protein'),
    burned,
    net: intake - burned,
    byMeal,
    cardioCount: log.cardio.length,
  };
}

function lastWeight(date) {
  const dates = Object.keys(state.logs)
    .filter((d) => Number(state.logs[d] && state.logs[d].weight) > 0)
    .sort();
  let found = null;
  for (const d of dates) {
    if (d <= date) found = { date: d, weight: Number(state.logs[d].weight) };
  }
  return found;
}

function cardioName(met) {
  const c = CARDIO_PRESETS.find((p) => p.met === met);
  return c ? c.name : 'คาร์ดิโอ';
}

/* ---------------- toast ---------------- */
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------------- render: shell ---------------- */
function renderShell() {
  const p = state.profile;
  const initial = initials(p.name);
  $('#side-avatar').textContent = initial;
  $('#mobile-avatar').textContent = initial;
  $('#side-name').textContent = p.name || 'คุณ';
  $('#side-goal').textContent = 'เป้า ' + p.goalWeight.toFixed(1) + ' กก.';
}

/* ---------------- render: today ---------------- */
function renderToday() {
  const p = state.profile;
  const plan = getPlan();
  const day = dayTotals(todayISO());
  const target = plan.ok ? plan.target : 0;
  const budget = target + day.burned;
  const remaining = budget - day.intake;
  const over = plan.ok && remaining < 0;

  const h = new Date().getHours();
  const part = h < 12 ? 'เช้า' : h < 17 ? 'บ่าย' : h < 20 ? 'เย็น' : 'ค่ำ';
  $('#greeting').textContent = p.name ? 'สวัสดีตอน' + part + ', ' + p.name : 'สวัสดีตอน' + part;
  $('#today-date').textContent = longDate(todayISO());
  $('#today-goal-pill').textContent = 'เป้า ' + p.goalWeight.toFixed(1) + ' กก.';

  $('#fig-in').textContent = fmt(day.intake);
  $('#fig-out').textContent = fmt(day.burned);
  $('#fig-net').textContent = fmt(day.net);

  const pct = plan.ok && budget > 0 ? clamp((day.intake / budget) * 100, 0, 100) : 0;
  const ring = $('#ring');
  ring.style.background = `conic-gradient(from -90deg, ${over ? '#e0602e' : '#16a34a'} ${pct.toFixed(
    1
  )}%, #e9f0ea 0)`;
  ring.classList.toggle('over', over);
  $('#ring-label').textContent = over ? 'เกินเป้า' : 'เหลือวันนี้';
  $('#ring-num').textContent = plan.ok ? fmt(Math.abs(remaining)) : '—';

  const bar = $('#today-bar');
  bar.style.width = pct.toFixed(1) + '%';
  bar.parentElement.classList.toggle('over', over);

  $('#today-note').textContent = !plan.ok
    ? 'กรอกข้อมูลในโปรไฟล์ให้ครบเพื่อคำนวณเป้าหมาย'
    : remaining >= 0
    ? 'กินได้อีก ' + fmt(remaining) + ' kcal · เป้า ' + fmt(target) + ' + เผา ' + fmt(day.burned)
    : 'เกินเป้าไป ' + fmt(-remaining) + ' kcal จากที่กินและเผาไป';

  $('#today-meal-target').textContent = plan.ok ? 'เป้า ' + fmt(target) + ' kcal/วัน' : 'เป้า —';

  $('#meal-summary').innerHTML = MEALS.map((m) => {
    const kcal = day.byMeal[m.id].kcal;
    return `<button class="meal-row" type="button" data-go="food" data-go-meal="${m.id}">
      <span class="meal-name">${m.label}</span>
      <span class="meal-kcal${kcal ? '' : ' zero'}">${kcal ? fmt(kcal) + ' kcal' : 'ยังไม่บันทึก'}</span>
      <span class="chev" aria-hidden="true">›</span>
    </button>`;
  }).join('');

  const weightInput = $('#today-weight');
  if (document.activeElement !== weightInput) {
    weightInput.value = day.log.weight ? day.log.weight.toFixed(1) : '';
    weightInput.placeholder = p.weight > 0 ? p.weight.toFixed(1) : 'กก.';
  }

  const lw = lastWeight(todayISO());
  $('#weight-pill').textContent = (lw ? lw.weight : p.weight).toFixed(1) + ' กก.';
  $('#weight-latest').textContent = lw
    ? 'ล่าสุด ' + lw.weight.toFixed(1) + ' กก. · ' + shortDate(lw.date)
    : 'ยังไม่มีบันทึกน้ำหนัก';

  const start = p.startWeight || p.weight;
  const cur = p.weight;
  const goal = p.goalWeight;
  let goalPct = 0;
  let goalText = '';
  if (start > goal + 0.05) {
    const total = start - goal;
    const lost = clamp(start - cur, 0, total);
    goalPct = (lost / total) * 100;
    goalText =
      lost >= total - 0.01
        ? 'ถึงเป้าหมายแล้ว 🎉'
        : 'ลดไปแล้ว ' + lost.toFixed(1) + ' กก. · เหลืออีก ' + (total - lost).toFixed(1) + ' กก.';
    if (cur > start) goalText = 'น้ำหนักเพิ่มขึ้น ' + (cur - start).toFixed(1) + ' กก. จากจุดเริ่มต้น';
  } else if (goal > start + 0.05) {
    goalText = 'เป้าหมาย: เพิ่มน้ำหนักเป็น ' + goal.toFixed(1) + ' กก.';
  } else {
    goalText = 'เป้าหมาย: รักษาน้ำหนักให้คงที่';
  }
  $('#goal-bar').style.width = goalPct.toFixed(1) + '%';
  $('#goal-text').textContent = goalText;
}

/* ---------------- render: food ---------------- */
function renderFood() {
  const day = dayTotals(selectedDate);
  const plan = getPlan();
  const target = plan.ok ? plan.target : 0;
  const budget = target + day.burned;
  const remaining = budget - day.intake;
  const over = plan.ok && remaining < 0;
  const proteinGoal = plan.ok ? Math.round(state.profile.weight * 1.6) : 0;

  $('#food-total').textContent = fmt(day.intake);
  $('#food-left-label').textContent = over ? 'เกิน' : 'เหลือ';
  $('#food-left').textContent = plan.ok ? fmt(Math.abs(remaining)) : '—';
  $('#food-protein').textContent = fmt(day.protein);
  $('#food-protein-goal').textContent = proteinGoal ? fmt(proteinGoal) : '—';

  const bar = $('#food-bar');
  bar.style.width = (plan.ok && budget > 0 ? clamp((day.intake / budget) * 100, 0, 100) : 0).toFixed(1) + '%';
  bar.parentElement.classList.toggle('over', over);

  $('#meal-tabs').innerHTML = MEALS.map((m) => {
    const kcal = day.byMeal[m.id].kcal;
    const active = m.id === selectedMeal;
    return `<button class="meal-tab${active ? ' active' : ''}" type="button" role="tab" aria-selected="${active}" data-tab-meal="${
      m.id
    }"><span>${m.label}</span><small>${kcal ? fmt(kcal) : '—'}</small></button>`;
  }).join('');

  const meal = mealById(selectedMeal);
  $('#rec-meal-label').textContent = meal.label;
  $('#rec-list').innerHTML = (RECS[selectedMeal] || [])
    .map(
      (r, i) => `<article class="rec-card">
        <div class="rec-thumb">
          <img src="${esc(r.image)}" alt="${esc(r.name)}" width="164" height="164" decoding="async" />
        </div>
        <div class="rec-name">${esc(r.name)}</div>
        <div class="rec-meta">${fmt(r.kcal)} kcal · P ${r.protein} ก.</div>
        <div class="rec-foot">
          <span class="rec-price">~${r.price} ฿</span>
          <button class="rec-add" type="button" data-add-rec="${i}" data-meal="${selectedMeal}" aria-label="เพิ่ม ${esc(
        r.name
      )}">+</button>
        </div>
      </article>`
    )
    .join('');

  const mealItems = day.byMeal[selectedMeal].items;
  $('#meal-log-title').textContent = 'มื้อ' + meal.label + 'ที่กิน';
  $('#meal-log-total').textContent = fmt(day.byMeal[selectedMeal].kcal) + ' kcal';
  $('#food-list').innerHTML = mealItems.length
    ? mealItems
        .map(
          (f) => `<li class="log-item">
            <div class="log-main">
              <div class="name">${esc(f.name)}</div>
              ${f.protein ? `<div class="sub">โปรตีน ${fmt(f.protein)} ก.</div>` : ''}
            </div>
            <span class="log-kcal">${fmt(f.kcal)}</span>
            <button class="del-btn" type="button" data-del="food" data-id="${esc(
              f.id
            )}" aria-label="ลบ ${esc(f.name)}">✕</button>
          </li>`
        )
        .join('')
    : '<li class="empty">ยังไม่มีรายการในมื้อนี้ — เลือกเมนูแนะนำด้านบนได้เลย</li>';

  renderMealPlan();
}

/* ---------------- render: meal plan sets ---------------- */
function deltaPill(diff, budget) {
  if (!(budget > 0)) return '';
  if (Math.abs(diff) <= budget * 0.1) return '<span class="delta near">ใกล้เป้า</span>';
  return diff < 0
    ? '<span class="delta under">-' + fmt(-diff) + ' kcal</span>'
    : '<span class="delta over">+' + fmt(diff) + ' kcal</span>';
}

function renderMealPlan() {
  const tabs = $('#meal-plan-tabs');
  const body = $('#meal-plan-body');
  if (!tabs || !body) return;
  const plan = getPlan();
  const target = plan.ok ? plan.target : 0;
  const set = mealSetById(state.ui.mealSet);
  const totals = mealSetTotals(set);

  tabs.innerHTML = MEAL_SETS.map((s) => {
    const t = mealSetTotals(s);
    const active = s.id === set.id;
    return `<button class="mp-tab${active ? ' active' : ''}" type="button" role="tab" aria-selected="${active}" data-meal-set="${
      s.id
    }"><span>${s.name}</span><small>${fmt(t.kcal)} kcal</small></button>`;
  }).join('');

  const pill = $('#meal-plan-target');
  if (pill) {
    pill.textContent = plan.ok ? 'เป้า ' + fmt(target) + ' kcal/วัน' : 'ยังไม่คำนวณเป้า';
    pill.className = 'pill ' + (plan.ok ? '' : 'muted');
  }

  const diff = target ? totals.kcal - target : 0;
  let totalDelta = '';
  if (plan.ok) {
    if (Math.abs(diff) <= target * 0.03) totalDelta = '<span class="delta near">พอดีเป้า</span>';
    else if (diff < 0) totalDelta = '<span class="delta under">ต่ำกว่าเป้า ' + fmt(-diff) + ' kcal</span>';
    else totalDelta = '<span class="delta over">เกินเป้า ' + fmt(diff) + ' kcal</span>';
  }

  const note = $('#meal-plan-note');
  if (note) {
    note.textContent = plan.ok
      ? set.note +
        ' · เป้าต่อมื้อ เช้า ' +
        fmt(target * 0.25) +
        ' / กลางวัน ' +
        fmt(target * 0.35) +
        ' / เย็น ' +
        fmt(target * 0.3) +
        ' / ว่าง ' +
        fmt(target * 0.1) +
        ' kcal'
      : 'กรอกโปรไฟล์ให้ครบเพื่อคำนวณแคลอรี่ที่กินได้ต่อวัน แล้วชุดนี้จะเทียบเป้าให้อัตโนมัติ';
  }

  body.innerHTML =
    '<div class="mp-level"><span class="mp-total">ชุดนี้ <b>' +
    fmt(totals.kcal) +
    '</b> kcal · P ' +
    fmt(totals.protein) +
    ' ก. · ' +
    totals.count +
    ' รายการ</span>' +
    totalDelta +
    '</div>' +
    MEALS.map((m) => {
      const mm = totals.byMeal[m.id];
      const budget = plan.ok ? Math.round(target * m.ratio) : 0;
      return `<section class="mp-meal">
        <div class="mp-head"><h4>${m.label}</h4><span>${budget ? 'เป้า ' + fmt(budget) + ' kcal' : '—'}</span></div>
        <ul class="mp-items">${mm.items
          .map(
            (r, i) => `<li class="mp-item">
              <span class="mp-name">${esc(r.name)}</span>
              <span class="mp-kcal">${fmt(r.kcal)} kcal</span>
              <button class="mp-add" type="button" data-add-set-item="${i}" data-set="${set.id}" data-meal="${
              m.id
            }" aria-label="เพิ่ม ${esc(r.name)}">+</button>
            </li>`
          )
          .join('')}</ul>
        <div class="mp-foot"><span>รวม ${fmt(mm.kcal)} kcal · P ${fmt(mm.protein)} ก.</span>${deltaPill(
        mm.kcal - budget,
        budget
      )}</div>
      </section>`;
    }).join('');

  const addBtn = $('#meal-plan-add');
  if (addBtn) {
    addBtn.dataset.addSet = set.id;
    addBtn.textContent = 'เพิ่มทั้งชุดนี้ (' + totals.count + ' รายการ · ' + fmt(totals.kcal) + ' kcal)';
  }
}

/* ================= GPS: เดิน / วิ่ง ================= */
const GPS_MAX_ACC = 35; /* เมตร — จุดที่แม่นยำต่ำกว่านี้จะไม่ถูกนำมาคิดระยะ */

const gps = {
  active: false,
  paused: false,
  watchId: null,
  startedAt: 0,
  elapsedMs: 0,
  distance: 0, /* กม. */
  kcal: 0,
  last: null,
  speed: 0, /* กม./ชม. */
  acc: null,
  wakeLock: null,
  uiTimer: null,
  mode: 'auto',
  points: [], /* {lat,lng} สำหรับวาดเส้นทาง */
  fixes: 0,
  lastMinute: 0,
};

function haversine(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const la1 = rad(a.lat);
  const la2 = rad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function metForSpeed(kmh) {
  if (!(kmh > 0)) return 3.0;
  if (kmh < 6.5) return clamp(2.0 + 0.45 * kmh, 2.5, 6.2); /* เดิน */
  return clamp(0.95 * kmh + 0.9, 7.0, 14); /* วิ่ง */
}

function gpsMode() {
  const el = $('#gps-mode');
  const v = el ? el.value : 'auto';
  return v === 'walk' || v === 'run' ? v : 'auto';
}

function metForMode(kmh, mode) {
  if (mode === 'walk') return clamp(2.0 + 0.45 * Math.max(kmh, 2.5), 2.5, 6.3);
  if (mode === 'run') return clamp(0.95 * Math.max(kmh, 6.5) + 0.9, 7.0, 14);
  return metForSpeed(kmh);
}

function roundCoord(v) {
  return Math.round(Number(v) * 1e5) / 1e5;
}

function simplifyRoute(points, max) {
  if (!Array.isArray(points) || !points.length) return [];
  let pts = points;
  if (points.length > max) {
    const step = (points.length - 1) / (max - 1);
    pts = [];
    for (let i = 0; i < max; i++) pts.push(points[Math.round(i * step)]);
  }
  return pts.map((p) => (Array.isArray(p) ? [roundCoord(p[0]), roundCoord(p[1])] : [roundCoord(p.lat), roundCoord(p.lng)]));
}

/* วาดเส้นทางแบบ SVG (ไม่ต้องโหลดแผนที่ออนไลน์) */
function routeSvg(points, opts = {}) {
  const w = opts.width || 320;
  const h = opts.height || 170;
  const pad = 16;
  const pts = (points || []).map((p) => (Array.isArray(p) ? { lat: Number(p[0]), lng: Number(p[1]) } : p));
  if (pts.length < 2) return '';

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of pts) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  const midLat = (minLat + maxLat) / 2;
  const kx = Math.max(0.15, Math.cos((midLat * Math.PI) / 180));
  let spanX = (maxLng - minLng) * kx;
  let spanY = maxLat - minLat;
  if (!(spanX > 0) && !(spanY > 0)) {
    spanX = 0.0002;
    spanY = 0.0002;
  }
  const usableW = w - pad * 2;
  const usableH = h - pad * 2;
  const scale = Math.min(usableW / (spanX || 1e-9), usableH / (spanY || 1e-9));
  const ox = pad + (usableW - spanX * scale) / 2;
  const oy = pad + (usableH - spanY * scale) / 2;
  const xy = (p) => [
    (ox + (p.lng - minLng) * kx * scale).toFixed(1),
    (oy + (maxLat - p.lat) * scale).toFixed(1),
  ];
  const line = pts.map((p) => xy(p).join(',')).join(' ');
  const start = xy(pts[0]);
  const end = xy(pts[pts.length - 1]);

  return (
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="เส้นทางที่วัดได้" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="${w}" height="${h}" fill="#f3f8f4"/>` +
    `<polyline points="${line}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>` +
    `<polyline points="${line}" fill="none" stroke="#16a34a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${start[0]}" cy="${start[1]}" r="5.5" fill="#ffffff" stroke="#0c7a37" stroke-width="2.5"/>` +
    `<circle cx="${end[0]}" cy="${end[1]}" r="5.5" fill="#16a34a" stroke="#ffffff" stroke-width="2"/>` +
    `</svg>`
  );
}

function mapsRouteUrl(route) {
  if (!Array.isArray(route) || route.length < 2) return '';
  const at = (p) => Number(p[0]).toFixed(5) + ',' + Number(p[1]).toFixed(5);
  const origin = at(route[0]);
  const dest = at(route[route.length - 1]);
  const inner = route.slice(1, -1);
  const wp = [];
  if (inner.length) {
    const step = Math.max(1, Math.floor(inner.length / 8));
    for (let i = 0; i < inner.length && wp.length < 8; i += step) wp.push(at(inner[i]));
  }
  let url =
    'https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=' + origin + '&destination=' + dest;
  if (wp.length) url += '&waypoints=' + encodeURIComponent(wp.join('|'));
  return url;
}

/* ---------- Leaflet (แผนที่ถนนจริง) โหลดเมื่อต้องใช้เท่านั้น ---------- */
const LEAFLET_ASSETS = {
  css: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  cssIntegrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',
  js: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  jsIntegrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=',
};
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIB = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

let leafletLoading = null;
let leafletFailed = false;
let gpsMap = null;
let gpsLine = null;
let gpsStartDot = null;
let gpsNowDot = null;
let routeModalMap = null;
let routeModalId = null;

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletFailed) return Promise.reject(new Error('leaflet unavailable'));
  if (leafletLoading) return leafletLoading;

  leafletLoading = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = LEAFLET_ASSETS.css;
    css.integrity = LEAFLET_ASSETS.cssIntegrity;
    css.crossOrigin = '';
    document.head.appendChild(css);

    const script = document.createElement('script');
    script.src = LEAFLET_ASSETS.js;
    script.integrity = LEAFLET_ASSETS.jsIntegrity;
    script.crossOrigin = '';
    script.async = true;
    script.onload = () => (window.L ? resolve(window.L) : reject(new Error('leaflet missing')));
    script.onerror = () => {
      leafletFailed = true;
      leafletLoading = null;
      reject(new Error('leaflet load failed'));
    };
    document.head.appendChild(script);
  });
  return leafletLoading;
}

function tileLayer(L) {
  return L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: OSM_ATTRIB });
}

let gpsLeafletInit = null;

function ensureGpsLeaflet() {
  if (gpsMap) return Promise.resolve(gpsMap);
  if (gpsLeafletInit) return gpsLeafletInit;

  gpsLeafletInit = (async () => {
    let L;
    try {
      L = await loadLeaflet();
    } catch (err) {
      gpsLeafletInit = null;
      return null;
    }
    const box = $('#gps-leaflet');
    if (!box) {
      gpsLeafletInit = null;
      return null;
    }
    box.hidden = false;
    gpsMap = L.map(box, { zoomControl: true }).setView([13.7563, 100.5018], 16);
    tileLayer(L).addTo(gpsMap);
    requestAnimationFrame(() => {
      if (gpsMap) gpsMap.invalidateSize();
    });
    return gpsMap;
  })();

  return gpsLeafletInit;
}

function drawGpsRoute() {
  if (!gpsMap || !window.L || gps.points.length < 2) return;
  const L = window.L;
  const latlngs = gps.points.map((p) => [p.lat, p.lng]);
  const last = latlngs[latlngs.length - 1];

  if (!gpsLine) {
    gpsLine = L.polyline(latlngs, {
      color: '#16a34a',
      weight: 5,
      opacity: 0.9,
      lineJoin: 'round',
    }).addTo(gpsMap);
    gpsStartDot = L.circleMarker(latlngs[0], {
      radius: 6,
      color: '#0c7a37',
      weight: 3,
      fillColor: '#ffffff',
      fillOpacity: 1,
    }).addTo(gpsMap);
    gpsMap.fitBounds(L.latLngBounds(latlngs).pad(0.25), { maxZoom: 17 });
  } else {
    gpsLine.setLatLngs(latlngs);
  }

  if (!gpsNowDot) {
    gpsNowDot = L.circleMarker(last, {
      radius: 7,
      color: '#ffffff',
      weight: 3,
      fillColor: '#16a34a',
      fillOpacity: 1,
    }).addTo(gpsMap);
  } else {
    gpsNowDot.setLatLng(last);
  }

  if (gps.points.length > 2) gpsMap.panTo(last, { animate: false });
}

function clearGpsRoute() {
  if (!gpsMap) return;
  [gpsLine, gpsStartDot, gpsNowDot].forEach((layer) => {
    if (layer) gpsMap.removeLayer(layer);
  });
  gpsLine = null;
  gpsStartDot = null;
  gpsNowDot = null;
}

function hideGpsMap() {
  const area = $('#gps-map-area');
  if (area) area.hidden = true;
  const box = $('#gps-map');
  if (box) {
    box.hidden = true;
    box.innerHTML = '';
  }
  const leaf = $('#gps-leaflet');
  if (leaf) leaf.hidden = true;
  clearGpsRoute();
}

function renderGpsMap() {
  const area = $('#gps-map-area');
  if (!area) return;
  const route = simplifyRoute(gps.points, 160);
  const has = route.length > 1;
  area.hidden = !has;
  const sketch = $('#gps-map');
  const leaf = $('#gps-leaflet');
  const foot = $('#gps-map-foot');
  const label = $('#gps-map-label');
  const link = $('#gps-map-link');

  if (!has) {
    if (sketch) sketch.hidden = true;
    if (leaf) leaf.hidden = true;
    if (foot) foot.hidden = true;
    return;
  }

  const url = mapsRouteUrl(route);
  if (foot) foot.hidden = !url;
  if (label) label.textContent = 'เส้นทาง · ' + route.length + ' จุด';
  if (link && url) link.href = url;

  if (window.L && gpsMap) {
    leaf.hidden = false;
    sketch.hidden = true;
    drawGpsRoute();
    gpsMap.invalidateSize();
  } else {
    leaf.hidden = true;
    sketch.hidden = false;
    sketch.innerHTML = routeSvg(route);
    ensureGpsLeaflet().then((m) => {
      if (m) renderGpsMap();
    });
  }
}

function fmtClock(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? h + ':' + pad2(m) + ':' + pad2(s) : pad2(m) + ':' + pad2(s);
}

function fmtPace(secPerKm) {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '—';
  let m = Math.floor(secPerKm / 60);
  let s = Math.round(secPerKm % 60);
  if (s === 60) {
    m += 1;
    s = 0;
  }
  return m + ':' + pad2(s);
}

function gpsElapsedMs() {
  return gps.elapsedMs + (gps.active && !gps.paused ? Date.now() - gps.startedAt : 0);
}

function gpsSetStatus(text, tone) {
  const el = $('#gps-status');
  if (!el) return;
  el.textContent = text;
  el.className = 'pill ' + (tone || '');
}

function renderGps() {
  if (!$('#gps-dist')) return;
  const ms = gpsElapsedMs();
  const dist = gps.distance;
  $('#gps-dist').textContent = dist.toFixed(2);
  $('#gps-time').textContent = fmtClock(ms);
  $('#gps-kcal').textContent = fmt(gps.kcal);
  $('#gps-speed').textContent = (gps.speed > 0 ? gps.speed.toFixed(1) : '0.0') + ' กม./ชม.';
  const pace = dist > 0.03 ? ms / 1000 / dist : 0;
  $('#gps-pace').textContent = pace > 0 ? fmtPace(pace) : '—';
  $('#gps-accuracy').textContent = gps.acc
    ? 'ความแม่นยำ ±' + Math.round(gps.acc) + ' ม.'
    : gps.active
    ? 'รอสัญญาณ GPS…'
    : 'ยังไม่ได้เปิด GPS';
  $('#gps-start').hidden = gps.active;
  $('#gps-pause').hidden = !gps.active;
  $('#gps-stop').hidden = !gps.active;
  $('#gps-pause').textContent = gps.paused ? 'ทำต่อ' : 'หยุดชั่วคราว';

  /* เตือนด้วยเสียงทุก ๆ 1 นาที */
  if (gps.active && !gps.paused) {
    const min = Math.floor(ms / 60000);
    if (min >= 1 && min > gps.lastMinute) {
      gps.lastMinute = min;
      const bits = ['ผ่านไป ' + min + ' นาที'];
      if (gps.distance >= 0.05) bits.push('ระยะ ' + gps.distance.toFixed(2) + ' กิโลเมตร');
      speak(bits.join(' '), '#gps-voice');
    }
  }
}

function gpsOnPosition(pos) {
  const c = pos.coords;
  const t = Date.now();
  gps.acc = Number.isFinite(c.accuracy) ? c.accuracy : null;
  let speed = Number.isFinite(c.speed) && c.speed >= 0 ? c.speed * 3.6 : 0;
  const fix = { lat: c.latitude, lng: c.longitude };

  if (gps.paused) {
    gps.speed = 0;
    gps.last = { ...fix, t };
    renderGps();
    return;
  }

  if (gps.last) {
    const dt = (t - gps.last.t) / 1000;
    const d = haversine(gps.last, fix);
    const implied = dt > 0 ? (d / dt) * 3.6 : 0;
    if (!(speed > 0)) speed = implied;
    const okAcc = !gps.acc || gps.acc <= GPS_MAX_ACC;
    if (okAcc && dt >= 0.5 && d >= 1.5 && implied <= 30) {
      gps.distance += d / 1000;
      const met = metForMode(implied > 0 ? implied : speed, gps.mode);
      gps.kcal += ((met * 3.5 * state.profile.weight) / 200) * (dt / 60);
    }
  }

  /* เก็บพิกัดไว้วาดเส้นทาง (สูงสุด 800 จุด) */
  const mapOk = !gps.paused && (!gps.acc || gps.acc <= GPS_MAX_ACC);
  if (mapOk && gps.points.length < 800) {
    gps.points.push({ lat: c.latitude, lng: c.longitude });
    gps.fixes += 1;
    if (gps.fixes % 3 === 1) renderGpsMap();
  }

  gps.speed = speed;
  gps.last = { ...fix, t };
  gpsSetStatus(gps.paused ? 'หยุดชั่วคราว' : 'กำลังบันทึก', gps.paused ? 'warn' : '');
  renderGps();
}

function gpsOnError(err) {
  const msg =
    err && err.code === 1
      ? 'ยังไม่ได้อนุญาตให้เข้าถึงตำแหน่ง — เปิดสิทธิ์ Location ให้เว็บนี้ก่อน'
      : err && err.code === 2
      ? 'หาสัญญาณ GPS ไม่ได้ — ออกไปที่โล่งแล้วลองใหม่'
      : 'GPS หมดเวลา — ลองอีกครั้ง';
  gpsSetStatus('GPS ผิดพลาด', 'bad');
  $('#gps-hint').textContent = msg;
  toast(msg);
}

async function gpsRequestWakeLock() {
  try {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    gps.wakeLock = await navigator.wakeLock.request('screen');
    gps.wakeLock.addEventListener('release', () => {
      gps.wakeLock = null;
    });
  } catch (err) {
    /* เครื่องไม่รองรับ — ไม่เป็นไร */
  }
}

function gpsReleaseWakeLock() {
  try {
    if (gps.wakeLock) gps.wakeLock.release();
  } catch (err) {
    /* ignore */
  }
  gps.wakeLock = null;
}

function gpsStart() {
  if (!('geolocation' in navigator)) return toast('เบราว์เซอร์นี้ไม่รองรับ GPS');
  if (!window.isSecureContext) {
    return toast('GPS ใช้ได้เฉพาะเมื่อเปิดผ่าน https — ลองเปิดจากลิงก์เว็บอีกครั้ง');
  }
  if (gps.active) {
    if (gps.paused) gpsResume();
    return;
  }

  gps.active = true;
  gps.paused = false;
  gps.distance = 0;
  gps.kcal = 0;
  gps.speed = 0;
  gps.acc = null;
  gps.last = null;
  gps.elapsedMs = 0;
  gps.startedAt = Date.now();
  gps.mode = gpsMode();
  gps.points = [];
  gps.fixes = 0;
  gps.lastMinute = 0;
  hideGpsMap();
  $('#gps-hint').textContent =
    (gps.mode === 'walk' ? 'โหมดเดิน · ' : gps.mode === 'run' ? 'โหมดวิ่ง · ' : '') +
    'กำลังจับสัญญาณ GPS… เปิด Location ให้เว็บนี้ และถือเครื่องให้โล่ง';

  gpsSetStatus('รอสัญญาณ GPS…', 'warn');
  gps.watchId = navigator.geolocation.watchPosition(gpsOnPosition, gpsOnError, {
    enableHighAccuracy: true,
    maximumAge: 0,
    timeout: 20000,
  });
  clearInterval(gps.uiTimer);
  gps.uiTimer = setInterval(renderGps, 1000);
  gpsRequestWakeLock();
  renderGps();
}

function gpsPause() {
  if (!gps.active || gps.paused) return;
  gps.elapsedMs += Date.now() - gps.startedAt;
  gps.paused = true;
  gps.speed = 0;
  gpsSetStatus('หยุดชั่วคราว', 'warn');
  renderGps();
}

function gpsResume() {
  if (!gps.active || !gps.paused) return;
  gps.paused = false;
  gps.startedAt = Date.now();
  gps.last = null;
  gpsSetStatus('กำลังบันทึก', '');
  renderGps();
}

function gpsStop() {
  if (!gps.active) return;
  if (!gps.paused) gps.elapsedMs += Date.now() - gps.startedAt;
  gps.active = false;
  gps.paused = false;
  if (gps.watchId !== null) {
    navigator.geolocation.clearWatch(gps.watchId);
    gps.watchId = null;
  }
  clearInterval(gps.uiTimer);
  gps.uiTimer = null;
  gpsReleaseWakeLock();

  const ms = gps.elapsedMs;
  const km = gps.distance;
  if (ms < 30000 && km < 0.02) {
    gpsSetStatus('สั้นเกินไป', 'muted');
    $('#gps-hint').textContent = 'บันทึกสั้นเกินไป (น้อยกว่า 30 วินาที / 20 เมตร) — ลองอีกครั้ง';
    renderGps();
    return;
  }

  const minutes = clamp(Math.round(ms / 60000) || 1, 1, 300);
  const secPerKm = km > 0.01 ? ms / 1000 / km : 0;
  const avgKmh = ms > 0 ? km / (ms / 3600000) : 0;
  const refSpeed = avgKmh || gps.speed || 4;
  const met = metForMode(refSpeed, gps.mode);
  const kcal = Math.max(1, Math.round(gps.kcal || calcBurn(met, minutes, state.profile.weight)));
  const name =
    gps.mode === 'walk'
      ? 'เดิน (GPS)'
      : gps.mode === 'run'
      ? 'วิ่ง (GPS)'
      : refSpeed < 6.5
      ? 'เดิน (GPS)'
      : 'วิ่ง (GPS)';
  const bits = [];
  if (km > 0.01) bits.push(km.toFixed(2) + ' กม.');
  bits.push(fmtClock(ms));
  if (secPerKm > 0) bits.push(fmtPace(secPerKm) + '/กม.');

  const route = simplifyRoute(gps.points, 120);
  pushCardio({
    id: uid(),
    name,
    met: Math.round(met * 10) / 10,
    minutes,
    kcal,
    detail: bits.join(' · '),
    distance: Math.round(km * 1000) / 1000,
    ...(route.length > 1 ? { route } : {}),
  });

  renderGpsMap();
  gpsSetStatus('บันทึกแล้ว ✓', '');
  $('#gps-hint').textContent =
    name +
    ' ' +
    (km > 0.01 ? km.toFixed(2) + ' กม. · ' : '') +
    fmtClock(ms) +
    ' · เผาผลาญ ' +
    fmt(kcal) +
    ' kcal' +
    (route.length > 1 ? ' · เปิดแผนที่เส้นทางได้ในรายการด้านล่าง' : '');
  gps.elapsedMs = 0;
  gps.distance = 0;
  gps.kcal = 0;
  gps.speed = 0;
  gps.acc = null;
  renderGps();
}

function gpsReset() {
  if (gps.watchId !== null) {
    navigator.geolocation.clearWatch(gps.watchId);
    gps.watchId = null;
  }
  clearInterval(gps.uiTimer);
  gps.uiTimer = null;
  gpsReleaseWakeLock();
  gps.active = false;
  gps.paused = false;
  gps.elapsedMs = 0;
  gps.distance = 0;
  gps.kcal = 0;
  gps.speed = 0;
  gps.acc = null;
  gps.last = null;
  gps.points = [];
  gps.fixes = 0;
  gps.lastMinute = 0;
  hideGpsMap();
  gpsSetStatus('ปิดอยู่', 'muted');
  $('#gps-hint').textContent = 'กดเริ่มแล้วเดินหรือวิ่งได้เลย — ระบบจะคำนวณระยะทาง เพซ และแคลอรี่ให้อัตโนมัติ (ต้องอนุญาตให้เข้าถึงตำแหน่ง)';
  renderGps();
}

/* ================= ตัวจับเวลาแบบเซ็ต ================= */
const TIMER_TYPES = [
  { name: 'กระโดดเชือก', met: 11.0 },
  { name: 'HIIT', met: 8.0 },
  { name: 'แพลงก์', met: 3.8 },
  { name: 'วิ่งอยู่กับที่', met: 8.0 },
  { name: 'แอโรบิก / เต้น', met: 7.3 },
  { name: 'ยกน้ำหนัก', met: 5.0 },
  { name: 'บอดี้เวท', met: 4.5 },
];

const TIMER_PRESETS = [
  { label: 'กระโดดเชือก 8×1:00 / พัก 0:30', type: 0, sets: 8, work: 60, rest: 30 },
  { label: 'HIIT 8×0:40 / พัก 0:20', type: 1, sets: 8, work: 40, rest: 20 },
  { label: 'แพลงก์ 5×0:45 / พัก 0:30', type: 2, sets: 5, work: 45, rest: 30 },
  { label: 'วิ่งสลับเดิน 10×1:00 / พัก 1:00', type: 3, sets: 10, work: 60, rest: 60 },
  { label: 'แอโรบิก 6×2:00 / พัก 1:00', type: 4, sets: 6, work: 120, rest: 60 },
];

const timer = {
  state: 'idle', /* idle | work | rest | done */
  paused: false,
  set: 0,
  sets: 8,
  workSec: 60,
  restSec: 30,
  phaseMs: 0,
  remainMs: 0,
  endAt: 0,
  tick: null,
  lastBeep: null,
  activeMs: 0,
  typeMet: 11,
  typeName: 'กระโดดเชือก',
};

let beepCtx = null;
function beep(freq, dur) {
  if ($('#timer-beep') && !$('#timer-beep').checked) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!beepCtx) beepCtx = new Ctx();
    if (beepCtx.state === 'suspended') beepCtx.resume();
    const t = beepCtx.currentTime;
    const osc = beepCtx.createOscillator();
    const gain = beepCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(beepCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  } catch (err) {
    /* ไม่มีเสียงก็ไม่เป็นไร */
  }
}

/* เสียงพูดนับเซ็ต (ภาษาไทย) — ใช้ Speech Synthesis ของเบราว์เซอร์ */
function speak(text, toggleSelector) {
  const toggle = $(toggleSelector || '#timer-voice');
  if (toggle && !toggle.checked) return;
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance !== 'function') return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'th-TH';
    u.rate = 1.05;
    u.pitch = 1;
    u.volume = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (err) {
    /* ไม่รองรับก็เงียบ */
  }
}

function vibrate(pattern) {
  if ($('#timer-beep') && !$('#timer-beep').checked) return;
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch (err) {
    /* ignore */
  }
}

function timerCfg() {
  const idx = clamp(Math.round(num($('#timer-type').value)), 0, TIMER_TYPES.length - 1);
  const t = TIMER_TYPES[idx] || TIMER_TYPES[0];
  return {
    sets: clamp(Math.round(num($('#iv-sets').value)) || 1, 1, 99),
    workSec: clamp(Math.round(num($('#iv-work-min').value)) * 60 + Math.round(num($('#iv-work-sec').value)), 0, 3600),
    restSec: clamp(Math.round(num($('#iv-rest').value)), 0, 600),
    met: t.met,
    name: t.name,
  };
}

function timerTotalSec(cfg) {
  return cfg.sets * cfg.workSec + Math.max(0, cfg.sets - 1) * cfg.restSec;
}

function renderTimer() {
  if (!$('#timer-clock')) return;
  const disp = $('#timer-display');
  const clock = $('#timer-clock');
  const phaseLabel = $('#timer-phase-label');
  const setLabel = $('#timer-set-label');
  const bar = $('#timer-bar');
  const pill = $('#timer-phase');
  const cfg = timerCfg();

  let phaseText = 'พร้อม';
  let tone = 'muted';
  let progress = 0;

  if (timer.state === 'idle') {
    clock.textContent = fmtClock(cfg.workSec * 1000);
    phaseLabel.textContent = 'พร้อมเริ่ม';
    setLabel.textContent = 'ทั้งหมด ' + cfg.sets + ' เซ็ต · พัก ' + fmtClock(cfg.restSec * 1000);
    disp.className = 'timer-display';
    progress = 0;
  } else if (timer.state === 'done') {
    clock.textContent = '✓';
    phaseLabel.textContent = 'ครบทุกเซ็ต';
    setLabel.textContent = timer.sets + ' เซ็ต · ' + fmtClock(timer.sets * timer.workSec * 1000) + ' ที่ทำจริง';
    disp.className = 'timer-display is-done';
    phaseText = 'เสร็จ';
    tone = '';
    progress = 100;
  } else {
    const remain = timer.paused ? timer.remainMs : Math.max(0, timer.endAt - Date.now());
    clock.textContent = fmtClock(Math.ceil(remain / 1000) * 1000);
    progress = timer.phaseMs > 0 ? clamp((1 - remain / timer.phaseMs) * 100, 0, 100) : 0;
    if (timer.state === 'work') {
      phaseText = timer.paused ? 'พักชั่วคราว' : 'ทำงาน';
      tone = timer.paused ? 'warn' : '';
      phaseLabel.textContent = timer.paused ? 'หยุดชั่วคราว' : 'ทำงาน';
      setLabel.textContent = 'เซ็ต ' + timer.set + ' / ' + timer.sets + ' · ' + timer.typeName;
      disp.className = 'timer-display is-work' + (timer.paused ? ' is-rest' : '');
    } else {
      phaseText = timer.paused ? 'พักชั่วคราว' : 'พัก';
      tone = 'warn';
      phaseLabel.textContent = timer.paused ? 'หยุดชั่วคราว' : 'พักหายใจ';
      setLabel.textContent = 'ต่อไปเซ็ต ' + Math.min(timer.set + 1, timer.sets) + ' / ' + timer.sets;
      disp.className = 'timer-display is-rest';
    }
  }

  pill.textContent = phaseText;
  pill.className = 'pill ' + tone;
  bar.style.width = progress.toFixed(1) + '%';

  $('#timer-start').hidden = timer.state === 'work' || timer.state === 'rest';
  $('#timer-pause').hidden = !(timer.state === 'work' || timer.state === 'rest');
  $('#timer-stop').hidden = !(timer.state === 'work' || timer.state === 'rest');
  $('#timer-pause').textContent = timer.paused ? 'ทำต่อ' : 'หยุดชั่วคราว';

  if (timer.state === 'idle') {
    const total = timerTotalSec(cfg);
    const kcal = calcBurn(cfg.met, cfg.sets * cfg.workSec / 60, state.profile.weight);
    $('#timer-hint').textContent =
      'ใช้เวลารวม ' + Math.round(total / 60) + ' นาที · เผาผลาญประมาณ ' + fmt(kcal) + ' kcal (นับเฉพาะเวลาที่ทำจริง)';
  }
}

function timerTick() {
  if ((timer.state !== 'work' && timer.state !== 'rest') || timer.paused) return;
  const left = timer.endAt - Date.now();
  if (left <= 0) {
    timer.remainMs = 0;
    timerAdvance();
    return;
  }
  timer.remainMs = left;
  const sec = Math.ceil(left / 1000);
  if (sec <= 3 && sec > 0 && timer.lastBeep !== sec) {
    timer.lastBeep = sec;
    beep(sec === 1 ? 1040 : 760, 0.09);
    if (sec === 3) speak(timer.state === 'rest' ? 'เตรียมตัว' : 'สาม');
    else if (sec === 2) speak('สอง');
    else speak('หนึ่ง');
  }
  renderTimer();
}

function timerStart() {
  if (timer.state === 'work' || timer.state === 'rest') {
    if (timer.paused) timerTogglePause();
    return;
  }
  const cfg = timerCfg();
  if (!(cfg.workSec > 0)) return toast('ตั้งเวลาทำงานก่อนนะ');
  timer.sets = cfg.sets;
  timer.workSec = cfg.workSec;
  timer.restSec = cfg.restSec;
  timer.typeMet = cfg.met;
  timer.typeName = cfg.name;
  timer.set = 1;
  timer.activeMs = 0;
  timer.paused = false;
  timer.state = 'work';
  timer.phaseMs = cfg.workSec * 1000;
  timer.remainMs = timer.phaseMs;
  timer.endAt = Date.now() + timer.phaseMs;
  timer.lastBeep = null;

  clearInterval(timer.tick);
  timer.tick = setInterval(timerTick, 200);
  beep(880, 0.14);
  vibrate(40);
  speak('เริ่ม เซ็ต 1 จาก ' + timer.sets);
  renderTimer();
}

function timerTogglePause() {
  if (timer.state !== 'work' && timer.state !== 'rest') return;
  if (timer.paused) {
    timer.paused = false;
    timer.endAt = Date.now() + timer.remainMs;
    timer.lastBeep = null;
  } else {
    timer.remainMs = Math.max(0, timer.endAt - Date.now());
    timer.paused = true;
  }
  renderTimer();
}

function timerAdvance() {
  if (timer.state === 'work') {
    timer.activeMs += timer.workSec * 1000;
    if (timer.set >= timer.sets) {
      timerFinish();
      return;
    }
    if (timer.restSec > 0) {
      timer.state = 'rest';
      timer.phaseMs = timer.restSec * 1000;
      timer.remainMs = timer.phaseMs;
      timer.endAt = Date.now() + timer.phaseMs;
      beep(520, 0.22);
      vibrate([50, 60, 50]);
      speak('พัก');
    } else {
      timer.set += 1;
      timer.phaseMs = timer.workSec * 1000;
      timer.remainMs = timer.phaseMs;
      timer.endAt = Date.now() + timer.phaseMs;
      beep(880, 0.22);
      vibrate(40);
      speak('เซ็ต ' + timer.set + ' จาก ' + timer.sets);
    }
  } else if (timer.state === 'rest') {
    timer.set += 1;
    timer.state = 'work';
    timer.phaseMs = timer.workSec * 1000;
    timer.remainMs = timer.phaseMs;
    timer.endAt = Date.now() + timer.phaseMs;
    beep(880, 0.22);
    vibrate(40);
    speak('เซ็ต ' + timer.set + ' จาก ' + timer.sets);
  }
  timer.lastBeep = null;
  renderTimer();
}

function saveTimerSession(activeMs) {
  const minutes = clamp(Math.round(activeMs / 60000) || 1, 1, 300);
  const perSet = timer.workSec * 1000;
  const setsDone = clamp(perSet > 0 ? Math.round(activeMs / perSet) || 1 : 1, 1, timer.sets);
  const met = timer.typeMet;
  const kcal = Math.max(1, calcBurn(met, minutes, state.profile.weight));
  const detail =
    setsDone + ' เซ็ต · ทำ ' + fmtClock(timer.workSec * 1000) + ' · พัก ' + fmtClock(timer.restSec * 1000);
  pushCardio({ id: uid(), name: timer.typeName, met, minutes, kcal, detail, sets: setsDone });
  toast('บันทึก ' + timer.typeName + ' ' + setsDone + ' เซ็ต · ' + fmt(kcal) + ' kcal');
}

function timerFinish() {
  clearInterval(timer.tick);
  timer.tick = null;
  timer.state = 'done';
  timer.remainMs = 0;
  timer.activeMs = timer.sets * timer.workSec * 1000;
  beep(1040, 0.3);
  setTimeout(() => beep(1320, 0.35), 220);
  vibrate([140, 70, 140, 70, 220]);
  speak('ครบ ' + timer.sets + ' เซ็ตแล้ว เก่งมาก');
  saveTimerSession(timer.activeMs);
  renderTimer();
}

function timerStop() {
  if (timer.state !== 'work' && timer.state !== 'rest') return;
  let active = timer.activeMs;
  if (timer.state === 'work') active += Math.max(0, timer.phaseMs - timer.remainMs);
  clearInterval(timer.tick);
  timer.tick = null;
  if (active >= 5000) {
    saveTimerSession(active);
  } else {
    toast('ยกเลิกแล้ว');
  }
  timer.state = 'idle';
  timer.paused = false;
  renderTimer();
}

function applyTimerPreset(p) {
  if (!p) return;
  if (timer.state === 'work' || timer.state === 'rest') timerStop();
  $('#timer-type').value = String(p.type);
  $('#iv-sets').value = p.sets;
  $('#iv-work-min').value = Math.floor(p.work / 60);
  $('#iv-work-sec').value = p.work % 60;
  $('#iv-rest').value = p.rest;
  timer.state = 'idle';
  renderTimer();
  toast('ตั้งค่า: ' + p.label);
}

function initActivityTools() {
  const sel = $('#timer-type');
  if (sel) {
    sel.innerHTML = TIMER_TYPES.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join('');
  }
  const presets = $('#timer-presets');
  if (presets) {
    presets.innerHTML = TIMER_PRESETS.map(
      (p, i) => `<button class="chip" type="button" data-preset="${i}">${esc(p.label)}</button>`
    ).join('');
  }
  gpsSetStatus('ปิดอยู่', 'muted');
  renderGps();
  renderTimer();
  const hint = $('#gps-hint');
  if (hint) {
    hint.textContent =
      (gpsMode() === 'walk' ? 'โหมดเดิน · ' : gpsMode() === 'run' ? 'โหมดวิ่ง · ' : 'โหมดอัตโนมัติ · ') +
      'กดเริ่มแล้วเดินหรือวิ่งได้เลย — ระบบคำนวณระยะทาง เพซ และแคลอรี่ให้อัตโนมัติ';
  }
}

/* ---------------- render: cardio ---------------- */
function updateCardioPreview() {
  const met = num($('#cardio-type').value);
  const minutes = num($('#cardio-min').value);
  const weight = state.profile.weight;
  if (!(met > 0 && minutes > 0) || !(weight > 0)) {
    $('#cardio-preview').textContent = 'เลือกกิจกรรมและระยะเวลาเพื่อดูแคลอรี่';
    return;
  }
  $('#cardio-preview').innerHTML =
    'เผาผลาญประมาณ <strong>' +
    fmt(calcBurn(met, minutes, weight)) +
    ' kcal</strong> · ' +
    esc(cardioName(met)) +
    ' ' +
    Math.round(minutes) +
    ' นาที';
}

function renderCardio() {
  const day = dayTotals(selectedDate);
  $('#cardio-total').textContent = fmt(day.burned);
  $('#cardio-count').textContent = day.cardioCount + ' กิจกรรม';

  $('#cardio-list').innerHTML = day.log.cardio.length
    ? day.log.cardio
        .map(
          (c) => `<li class="log-item">
            <div class="log-main">
              <div class="name">${esc(c.name)}</div>
              <div class="sub">${c.detail ? esc(c.detail) : Math.round(c.minutes) + ' นาที · MET ' + c.met}</div>
            </div>
            <span class="log-kcal burn">${fmt(c.kcal)}</span>
            ${
              c.route && c.route.length > 1
                ? `<button class="map-btn" type="button" data-route="${esc(
                    c.id
                  )}" aria-label="ดูแผนที่เส้นทาง">🗺</button>`
                : ''
            }
            <button class="del-btn" type="button" data-del="cardio" data-id="${esc(
              c.id
            )}" aria-label="ลบ ${esc(c.name)}">✕</button>
          </li>`
        )
        .join('')
    : '<li class="empty">ยังไม่มีคาร์ดิโอสำหรับวันนี้</li>';

  updateCardioPreview();
}

/* ---------------- route modal ---------------- */
function openRouteModal(id) {
  const log = readLog(selectedDate);
  const item = log.cardio.find((c) => c.id === id);
  if (!item || !Array.isArray(item.route) || item.route.length < 2) return;
  const url = mapsRouteUrl(item.route);
  $('#route-title').textContent = item.name;
  $('#route-meta').textContent = (item.detail ? item.detail + ' · ' : '') + fmt(item.kcal) + ' kcal';
  const link = $('#route-link');
  if (url) {
    link.href = url;
    link.hidden = false;
  } else {
    link.hidden = true;
  }

  routeModalId = id;
  const sketch = $('#route-map');
  sketch.innerHTML = routeSvg(item.route, { width: 640, height: 360 });
  sketch.hidden = false;
  const leaf = $('#route-leaflet');
  leaf.hidden = true;
  $('#route-modal').hidden = false;

  loadLeaflet()
    .then((L) => {
      if ($('#route-modal').hidden || routeModalId !== id) return;
      showRouteLeaflet(item.route, L);
    })
    .catch(() => {
      /* ไม่มีเน็ต/โหลดไม่ได้ → ใช้ภาพเส้นทางแบบ SVG แทน */
    });
}

function showRouteLeaflet(route, L) {
  const box = $('#route-leaflet');
  if (!box) return;
  if (routeModalMap) {
    routeModalMap.remove();
    routeModalMap = null;
  }
  const latlngs = route.map((p) => [Number(p[0]), Number(p[1])]);
  box.hidden = false;
  box.innerHTML = '';
  routeModalMap = L.map(box, { zoomControl: true }).setView(latlngs[0], 16);
  tileLayer(L).addTo(routeModalMap);
  L.polyline(latlngs, { color: '#16a34a', weight: 5, opacity: 0.92, lineJoin: 'round' }).addTo(routeModalMap);
  L.circleMarker(latlngs[0], { radius: 6, color: '#0c7a37', weight: 3, fillColor: '#fff', fillOpacity: 1 }).addTo(
    routeModalMap
  );
  L.circleMarker(latlngs[latlngs.length - 1], {
    radius: 6,
    color: '#fff',
    weight: 2,
    fillColor: '#16a34a',
    fillOpacity: 1,
  }).addTo(routeModalMap);
  routeModalMap.fitBounds(L.latLngBounds(latlngs).pad(0.25), { maxZoom: 17 });
  setTimeout(() => {
    if (routeModalMap) routeModalMap.invalidateSize();
  }, 90);
  $('#route-map').hidden = true;
}

function closeRouteModal() {
  $('#route-modal').hidden = true;
  routeModalId = null;
  if (routeModalMap) {
    routeModalMap.remove();
    routeModalMap = null;
  }
  const leaf = $('#route-leaflet');
  if (leaf) {
    leaf.hidden = true;
    leaf.innerHTML = '';
  }
}

/* ---------------- weekly stats ---------------- */
function renderWeeklyStats() {
  const grid = $('#weekly-stats');
  if (!grid) return;
  const days = [];
  let km = 0;
  let sets = 0;
  let minutes = 0;
  let kcal = 0;
  let activeDays = 0;

  for (let i = 6; i >= 0; i--) {
    const date = addDays(todayISO(), -i);
    const log = readLog(date);
    const dKm = sum(log.cardio, 'distance');
    const dSets = sum(log.cardio, 'sets');
    const dMin = sum(log.cardio, 'minutes');
    const dKcal = sum(log.cardio, 'kcal');
    const active = dMin > 0;
    if (active) activeDays += 1;
    km += dKm;
    sets += dSets;
    minutes += dMin;
    kcal += dKcal;
    days.push({ date, km: dKm, minutes: dMin, active });
  }

  grid.innerHTML =
    '<div class="gps-stat"><span>ระยะรวม</span><strong>' +
    km.toFixed(2) +
    '</strong><small>กม.</small></div>' +
    '<div class="gps-stat"><span>เซ็ตรวม</span><strong>' +
    fmt(sets) +
    '</strong><small>เซ็ต</small></div>' +
    '<div class="gps-stat"><span>เวลารวม</span><strong>' +
    fmt(minutes) +
    '</strong><small>นาที</small></div>' +
    '<div class="gps-stat"><span>แคลรวม</span><strong>' +
    fmt(kcal) +
    '</strong><small>kcal</small></div>';

  const maxKm = Math.max.apply(
    null,
    days.map((d) => d.km).concat([0.001])
  );

  $('#weekly-bars').innerHTML = days
    .map((d) => {
      const h = d.km > 0 ? Math.max(8, Math.round((d.km / maxKm) * 100)) : 0;
      const value = d.km >= 0.005 ? d.km.toFixed(1) : d.minutes ? Math.round(d.minutes) + '′' : '';
      return (
        '<div class="wb' +
        (d.active ? '' : ' is-rest') +
        (d.date === todayISO() ? ' is-today' : '') +
        '" title="' +
        d.date +
        '"><small>' +
        (value || '&nbsp;') +
        '</small><b style="height:' +
        h +
        '%"></b><span>' +
        weekdayShort(d.date) +
        '</span></div>'
      );
    })
    .join('');

  const pill = $('#weekly-pill');
  pill.textContent = activeDays + ' วัน';
  pill.className = 'pill ' + (activeDays ? '' : 'muted');
  $('#weekly-note').textContent =
    km > 0 || sets > 0
      ? 'ระยะทาง ' +
        km.toFixed(2) +
        ' กม. · ' +
        fmt(sets) +
        ' เซ็ต · ' +
        fmt(minutes) +
        ' นาที ใน 7 วันล่าสุด'
      : 'ยังไม่มีข้อมูลกิจกรรมใน 7 วันล่าสุด — เริ่มเดิน/วิ่งด้วย GPS หรือใช้ตัวจับเวลาได้เลย';
}

/* ---------------- render: date bars ---------------- */
function renderDateBars() {
  const today = todayISO();
  $$('.date-input').forEach((el) => {
    el.value = selectedDate;
    el.max = today;
  });
  $$('[data-day="1"]').forEach((el) => {
    el.disabled = selectedDate >= today;
  });
  $$('[data-today]').forEach((el) => {
    el.hidden = selectedDate === today;
  });
}

/* ---------------- render: plan ---------------- */
function renderPlan() {
  const plan = getPlan();
  const p = state.profile;
  const box = $('#plan-summary');
  const bmi = $('#plan-bmi');

  if (!plan.ok) {
    bmi.textContent = 'BMI —';
    bmi.className = 'pill muted';
    box.innerHTML =
      '<p class="muted small">กรอกข้อมูลในโปรไฟล์ให้ครบเพื่อดูแผนของคุณ</p>' +
      '<button class="btn primary block mt" type="button" data-nav="profile">ไปที่โปรไฟล์</button>';
    return;
  }

  bmi.textContent = 'BMI ' + plan.bmi.toFixed(1) + ' · ' + plan.bmiCat.label;
  bmi.className = 'pill ' + (plan.bmiCat.tone === 'ok' ? '' : plan.bmiCat.tone);

  const verb = plan.mode === 'lose' ? 'ลด' : plan.mode === 'gain' ? 'เพิ่ม' : 'คง';
  const rate = plan.perWeek;

  let html = `<div class="plan-grid">
    <div class="stat"><span>แคลอรี่/วัน</span><strong>${fmt(plan.target)}</strong><small>kcal</small></div>
    <div class="stat"><span>${verb}/สัปดาห์</span><strong>${rate.toFixed(2)}</strong><small>กก.</small></div>
    <div class="stat"><span>ถึงเป้า</span><strong>${plan.mode === 'maintain' ? '—' : '~' + plan.weeksNeeded}</strong><small>สัปดาห์</small></div>
  </div>`;

  html += `<div class="kv"><span>BMR / TDEE</span><strong>${fmt(plan.bmr)} / ${fmt(plan.tdee)} kcal</strong></div>`;
  html += `<div class="kv"><span>งบที่ต้อง${plan.mode === 'gain' ? 'เพิ่ม' : 'ลด'}</span><strong>${fmt(
    Math.abs(plan.tdee - plan.target)
  )} kcal/วัน</strong></div>`;
  html += `<div class="kv"><span>น้ำหนัก</span><strong>${p.weight.toFixed(1)} → ${p.goalWeight.toFixed(
    1
  )} กก. (${p.weeks} สัปดาห์)</strong></div>`;

  if (plan.mode !== 'maintain') {
    html += `<div class="meal-plan">${MEALS.map(
      (m) =>
        `<div><span>${m.label}</span><strong>${fmt(plan.target * m.ratio)}</strong></div>`
    ).join('')}</div>`;
  }

  if (plan.capped) {
    html += `<div class="notice">เป้าแคลอรี่ถูกจำกัดขั้นต่ำที่ ${fmt(
      plan.floor
    )} kcal/วัน — ลองเพิ่มระยะเวลาหรือปรับน้ำหนักเป้าหมายให้พอดีขึ้น</div>`;
  }
  if (plan.mode === 'lose' && plan.ratePct > 1) {
    html += `<div class="notice red">ลดเร็วเกิน 1% ของน้ำหนักตัว/สัปดาห์ (${plan.ratePct.toFixed(
      1
    )}%) — อาจสูญเสียกล้ามเนื้อ ควรเพิ่มระยะเวลาหรือลดความต่างของเป้าหมาย</div>`;
  }
  if (plan.bmi < 18.5 && plan.mode === 'lose') {
    html += '<div class="notice red">BMI ต่ำกว่าเกณฑ์อยู่แล้ว การลดน้ำหนักต่ออาจไม่ปลอดภัย</div>';
  }
  if (plan.mode === 'lose' && plan.ratePct <= 0.75 && !plan.capped) {
    html += '<div class="notice green">อัตรานี้อยู่ในเกณฑ์ที่ดี ค่อย ๆ ลดอย่างต่อเนื่องจะรักษากล้ามเนื้อได้ดี</div>';
  }

  html += '<button class="btn ghost block mt" type="button" data-nav="profile">ปรับเป้าหมาย</button>';
  box.innerHTML = html;

  renderCharts();
}

/* ---------------- charts ---------------- */
function niceStep(raw) {
  if (!(raw > 0)) return 1;
  const exp = Math.floor(Math.log10(raw));
  const base = Math.pow(10, exp);
  const f = raw / base;
  let nice;
  if (f <= 1) nice = 1;
  else if (f <= 2) nice = 2;
  else if (f <= 5) nice = 5;
  else nice = 10;
  return nice * base;
}

function chartWidth(el, fallback) {
  const w = el.clientWidth || el.parentElement?.clientWidth || 0;
  return Math.max(280, Math.round(w || fallback));
}

function renderWeightChart() {
  if (currentTab !== 'plan') return;
  const el = $('#weight-chart');
  if (!el) return;
  const pill = $('#weight-pill');
  const today = todayISO();

  let pts = Object.keys(state.logs)
    .filter((d) => Number(state.logs[d] && state.logs[d].weight) > 0)
    .sort()
    .map((d) => ({ date: d, w: Number(state.logs[d].weight) }));

  if (pts.every((p) => p.date !== today) && state.profile.weight > 0) {
    pts.push({ date: today, w: state.profile.weight });
    pts.sort((a, b) => a.date.localeCompare(b.date));
  }
  pts = pts.slice(-40);

  if (!pts.length) {
    pill.textContent = '—';
    el.innerHTML = '<div class="empty">ยังไม่มีข้อมูลน้ำหนัก</div>';
    return;
  }

  const last = pts[pts.length - 1];
  pill.textContent = last.w.toFixed(1) + ' กก.';

  const W = chartWidth(el, 340);
  const H = 230;
  const pad = { l: 42, r: 14, t: 16, b: 30 };
  const plan = getPlan();
  const goalW = state.profile.goalWeight;

  const times = pts.map((p) => fromISO(p.date).getTime());
  const tMin = Math.min(...times);
  const tMax = Math.max(...times);
  const xs = (t) =>
    tMax === tMin
      ? pad.l + (W - pad.l - pad.r) / 2
      : pad.l + ((t - tMin) / (tMax - tMin)) * (W - pad.l - pad.r);

  const values = pts.map((p) => p.w);
  if (plan.ok) values.push(goalW);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 1) {
    lo -= 0.5;
    hi += 0.5;
  }
  const step = niceStep((hi - lo) / 4);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ys = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);

  let grid = '';
  for (let v = lo; v <= hi + step * 0.001; v += step) {
    const y = ys(v);
    grid += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(
      1
    )}" class="grid-line"/>`;
    grid += `<text x="${pad.l - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="axis-text">${
      step < 1 ? v.toFixed(1) : fmt(v)
    }</text>`;
  }

  const coords = pts.map((p) => [xs(fromISO(p.date).getTime()), ys(p.w)]);
  const line = coords.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ');
  const area =
    line +
    ` L ${coords[coords.length - 1][0].toFixed(1)} ${ys(lo).toFixed(1)}` +
    ` L ${coords[0][0].toFixed(1)} ${ys(lo).toFixed(1)} Z`;

  let goalLine = '';
  if (plan.ok) {
    const gy = ys(goalW);
    goalLine =
      `<line x1="${pad.l}" y1="${gy.toFixed(1)}" x2="${W - pad.r}" y2="${gy.toFixed(
        1
      )}" class="goal-line"/>` +
      `<text x="${W - pad.r}" y="${(gy - 6).toFixed(1)}" text-anchor="end" class="goal-text">เป้า ${goalW.toFixed(
        1
      )}</text>`;
  }

  const dots = pts
    .map(
      (p, i) =>
        `<circle cx="${coords[i][0].toFixed(1)}" cy="${coords[i][1].toFixed(
          1
        )}" r="3.4" class="dot"><title>${esc(shortDate(p.date))}: ${p.w.toFixed(1)} กก.</title></circle>`
    )
    .join('');

  const first = pts[0].date;
  const lastDate = pts[pts.length - 1].date;
  let xLabels = '';
  if (first === lastDate) {
    xLabels = `<text x="${W / 2}" y="${H - 8}" text-anchor="middle" class="axis-text">${esc(
      shortDate(first)
    )}</text>`;
  } else {
    xLabels =
      `<text x="${pad.l}" y="${H - 8}" text-anchor="start" class="axis-text">${esc(
        shortDate(first)
      )}</text>` +
      `<text x="${W - pad.r}" y="${H - 8}" text-anchor="end" class="axis-text">${esc(
        shortDate(lastDate)
      )}</text>`;
  }

  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟแนวโน้มน้ำหนัก">
    <defs>
      <linearGradient id="warea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(22,163,74,.28)"/>
        <stop offset="100%" stop-color="rgba(22,163,74,0)"/>
      </linearGradient>
    </defs>
    ${grid}
    <path d="${area}" fill="url(#warea)" stroke="none"/>
    ${goalLine}
    <path d="${line}" class="line-path"/>
    ${dots}
    ${xLabels}
  </svg>`;
}

function renderWeekChart() {
  if (currentTab !== 'plan') return;
  const el = $('#week-chart');
  if (!el) return;
  const pill = $('#week-pill');
  const plan = getPlan();
  const today = todayISO();
  const days = [];

  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i);
    const log = readLog(d);
    const intake = sum(log.food, 'kcal');
    const burned = sum(log.cardio, 'kcal');
    days.push({
      date: d,
      intake,
      burned,
      net: intake - burned,
      has: log.food.length + log.cardio.length > 0,
    });
  }

  const tracked = days.filter((d) => d.has);
  const target = plan.ok ? plan.target : 0;

  if (!tracked.length) {
    pill.textContent = plan.ok ? 'เป้า ' + fmt(target) + ' kcal' : '—';
    el.innerHTML = '<div class="empty">ยังไม่มีรายการอาหารหรือคาร์ดิโอใน 7 วันล่าสุด</div>';
    return;
  }

  pill.textContent =
    'เฉลี่ย ' + fmt(tracked.reduce((s, d) => s + Math.max(0, d.net), 0) / tracked.length) + ' kcal/วัน';
  pill.className = 'pill muted';

  const W = chartWidth(el, 340);
  const H = 230;
  const pad = { l: 40, r: 12, t: 22, b: 30 };
  const maxRaw = Math.max(target, ...days.map((d) => Math.max(0, d.net)), 1);
  const step = niceStep(maxRaw / 4);
  const maxScale = Math.ceil(maxRaw / step) * step;
  const ys = (v) => pad.t + (1 - v / maxScale) * (H - pad.t - pad.b);

  let grid = '';
  for (let v = 0; v <= maxScale + 1e-6; v += step) {
    const y = ys(v);
    grid += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(
      1
    )}" class="grid-line"/>`;
    grid += `<text x="${pad.l - 7}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="axis-text">${fmt(
      v
    )}</text>`;
  }

  const innerW = W - pad.l - pad.r;
  const band = innerW / 7;

  const bars = days
    .map((d, i) => {
      const cx = pad.l + band * i + band / 2;
      const bw = Math.min(26, band * 0.54);
      const isToday = d.date === today;
      const net = Math.max(0, d.net);
      const showBar = d.has && net > 0;
      const y = ys(net);
      const h = Math.max(0, ys(0) - y);
      const over = target > 0 && net > target;
      const labelY = showBar ? y - 6 : ys(0) - 6;
      const valueText = d.has
        ? `<text x="${cx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" class="axis-text${
            showBar ? ' strong' : ''
          }">${fmt(net)}</text>`
        : '';
      const rect = showBar
        ? `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(
            1
          )}" height="${h.toFixed(1)}" rx="5" class="bar-rect${over ? ' over' : ''}${
            isToday ? ' today' : ''
          }"><title>${esc(shortDate(d.date))}: สุทธิ ${fmt(net)} kcal (กิน ${fmt(
            d.intake
          )} / เผา ${fmt(d.burned)})</title></rect>`
        : '';

      return (
        rect +
        valueText +
        `<text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle" class="axis-text${
          isToday ? ' today-label' : ''
        }">${esc(weekdayShort(d.date))}</text>`
      );
    })
    .join('');

  const targetLine =
    target > 0
      ? `<line x1="${pad.l}" y1="${ys(target).toFixed(1)}" x2="${W - pad.r}" y2="${ys(target).toFixed(
          1
        )}" class="goal-line"/>` +
        `<text x="${W - pad.r}" y="${(ys(target) - 5).toFixed(
          1
        )}" text-anchor="end" class="goal-text">เป้า ${fmt(target)}</text>`
      : '';

  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟสุทธิแคลอรี่ 7 วัน">
    ${grid}
    ${bars}
    ${targetLine}
  </svg>`;
}

function renderCharts() {
  if (currentTab !== 'plan') return;
  renderWeightChart();
  renderWeekChart();
}

/* ---------------- render: profile ---------------- */
function renderProfileHead() {
  const p = state.profile;
  const plan = getPlan();
  const initial = initials(p.name);

  $('#profile-avatar').textContent = initial;
  $('#profile-name').textContent = p.name || 'โปรไฟล์ของฉัน';
  $('#profile-sub').textContent =
    p.weight.toFixed(1) + ' กก. · เป้า ' + p.goalWeight.toFixed(1) + ' กก. · ' + p.weeks + ' สัปดาห์';
  $('#profile-bmi').textContent = plan.ok ? 'BMI ' + plan.bmi.toFixed(1) : 'BMI —';
  $('#profile-bmi').className = 'pill ' + (plan.ok ? (plan.bmiCat.tone === 'ok' ? '' : plan.bmiCat.tone) : 'muted');

  $('#profile-stats').innerHTML = plan.ok
    ? `<div class="stat"><span>BMR</span><strong>${fmt(plan.bmr)}</strong><small>kcal/วัน</small></div>
       <div class="stat"><span>TDEE</span><strong>${fmt(plan.tdee)}</strong><small>kcal/วัน</small></div>
       <div class="stat"><span>เป้าหมาย</span><strong>${fmt(plan.target)}</strong><small>kcal/วัน</small></div>`
    : '';
}

function fillProfileForm() {
  const p = state.profile;
  $('#pf-name').value = p.name;
  $('#pf-sex').value = p.sex;
  $('#pf-age').value = p.age;
  $('#pf-height').value = p.height;
  $('#pf-weight').value = p.weight;
  $('#pf-activity').value = p.activity;
  $('#pf-goal').value = p.goalWeight;
  $('#pf-weeks').value = p.weeks;
}

/* ---------------- online: search & photo ---------------- */
const API_BASE_KEY = 'fitplan.apiBase';

function getApiBase() {
  if (!storage) return '';
  try {
    return String(storage.getItem(API_BASE_KEY) || '').trim().replace(/\/+$/, '');
  } catch (err) {
    return '';
  }
}

function setApiBase(v) {
  if (!storage) return;
  try {
    const s = String(v || '').trim().replace(/\/+$/, '');
    if (s) storage.setItem(API_BASE_KEY, s);
    else storage.removeItem(API_BASE_KEY);
  } catch (err) {
    /* ignore */
  }
}

function parseApi(r) {
  if (!r.ok) {
    return r
      .json()
      .catch(() => ({}))
      .then((j) => {
        throw new Error(j.message || 'คำขอไม่สำเร็จ (' + r.status + ')');
      });
  }
  return r.json();
}

/* เรียก backend ได้สองแบบ:
   - ถ้าตั้งลิงก์ Apps Script (หน้าโปรไฟล์) → เรียก Apps Script
   - ถ้าไม่มี → เรียก same-origin (โหมด node server.js) */
function apiFetch(action, params, method) {
  const base = getApiBase();
  if (base) {
    if (method === 'POST') {
      return fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ action: action }, params || {})),
      }).then(parseApi);
    }
    const qs = [['action', action]]
      .concat(Object.entries(params || {}))
      .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v))
      .join('&');
    return fetch(base + '?' + qs).then(parseApi);
  }
  if (action === 'health') return fetch('/api/health').then(parseApi);
  if (action === 'search')
    return fetch('/api/search?q=' + encodeURIComponent((params && params.q) || '')).then(parseApi);
  if (action === 'vision') {
    return fetch('/api/vision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params || {}),
    }).then(parseApi);
  }
  return Promise.reject(new Error('ไม่รู้จัก action: ' + action));
}

function checkOnline() {
  return apiFetch('health')
    .then((j) => Boolean(j && j.ok))
    .catch(() => false);
}

function requireOnline() {
  return checkOnline().then((ok) => {
    if (!ok) {
      toast(
        getApiBase()
          ? 'ติดต่อ backend ไม่ได้ — ตรวจลิงก์ Apps Script ในหน้าโปรไฟล์'
          : 'ยังไม่ได้ตั้งค่า backend — ตั้งลิงก์ Apps Script ในหน้าโปรไฟล์ (หรือรัน node server.js)'
      );
      throw new Error('offline');
    }
    return true;
  });
}

async function runSearch() {
  const q = $('#search-q').value.trim();
  if (!q) return toast('พิมพ์คำค้นก่อนนะ');
  const box = $('#search-results');
  box.innerHTML = '<div class="search-empty">กำลังค้นหา…</div>';

  // 1) ฐานข้อมูลท้องถิ่น (ตารางแคลอรี่ 1,449 รายการ) — เร็ว ใช้ได้แม้ออฟไลน์
  const local = searchFatnever(q);

  // 2) backend (Google Sheet + CP) — ถ้าตั้งค่าไว้
  let remote = [];
  try {
    if (await checkOnline()) {
      const j = await apiFetch('search', { q: q });
      remote = j.items || [];
    }
  } catch (err) {
    /* ไม่มี backend ก็ใช้เฉพาะข้อมูลท้องถิ่น */
  }

  searchResults = local.concat(remote);
  renderSearchResults();
  if (!searchResults.length) {
    box.innerHTML = '<div class="search-empty">ไม่พบผลลัพธ์ ลองคำอื่น</div>';
  }
}

function searchFatnever(q) {
  const list = (typeof window !== 'undefined' && window.FATNEVER_FOODS) || [];
  q = q.trim().toLowerCase();
  if (!q || !list.length) return [];
  const out = [];
  for (const f of list) {
    if (f[0].toLowerCase().indexOf(q) !== -1) {
      out.push({ name: f[0], kcal: f[1], protein: 0, image: '', category: f[2], source: 'fatnever' });
      if (out.length >= 24) break;
    }
  }
  return out;
}

function renderSearchResults() {
  const box = $('#search-results');
  if (!searchResults.length) {
    box.innerHTML = '<div class="search-empty">ไม่พบผลลัพธ์ ลองคำอื่น</div>';
    return;
  }
  box.innerHTML = searchResults
    .map((r, i) => {
      const hasKcal = Number(r.kcal) > 0;
      const img = r.image || '';
      const meta = [r.category, r.weight].filter(Boolean).join(' · ');
      const kcalText = hasKcal
        ? fmt(r.kcal) + ' kcal' + (r.protein ? ' · P ' + fmt(r.protein) : '')
        : 'แตะ + เพื่อคำนวณแคล';
      const tag = r.source === 'sheet' ? 'ของฉัน' : r.source === 'fatnever' ? 'ตารางแคล' : 'CP';
      return `<article class="rec-card">
        <div class="rec-thumb">${
          img
            ? `<img src="${esc(img)}" alt="${esc(r.name)}" loading="lazy" referrerpolicy="no-referrer" />`
            : '<span class="rec-noimg" aria-hidden="true">🍽</span>'
        }</div>
        <div class="rec-name">${esc(r.name)}</div>
        <div class="rec-meta">${esc(kcalText)}</div>
        ${meta ? `<div class="rec-meta">${esc(meta)}</div>` : ''}
        <div class="rec-foot">
          <span class="rec-price">${esc(tag)}</span>
          <button class="rec-add" type="button" data-online-add="${i}" aria-label="เพิ่ม ${esc(r.name)}">+</button>
        </div>
      </article>`;
    })
    .join('');
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        const max = 1200;
        if (w > max || h > max) {
          const s = Math.min(max / w, max / h);
          w = Math.round(w * s);
          h = Math.round(h * s);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ dataUrl, mime: 'image/jpeg' });
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('อ่านรูปไม่สำเร็จ'));
    };
    img.src = url;
  });
}

function photoLoading(show) {
  const box = $('#photo-result');
  if (show) {
    box.hidden = false;
    box.innerHTML = '<div class="photo-loading"><span class="spinner"></span> กำลังวิเคราะห์รูป…</div>';
  } else {
    box.hidden = true;
    box.innerHTML = '';
  }
}

async function handlePhoto(file) {
  await requireOnline();
  photoLoading(true);
  try {
    const { dataUrl, mime } = await compressImage(file);
    const base64 = dataUrl.split(',')[1];
    const j = await apiFetch('vision', { image: base64, mime }, 'POST');
    renderPhotoResult(j);
  } catch (err) {
    photoLoading(false);
    if (err.message !== 'offline') toast('วิเคราะห์ไม่สำเร็จ: ' + err.message);
  }
}

function renderPhotoResult(j) {
  const box = $('#photo-result');
  box.hidden = false;
  box.innerHTML = `<div class="photo-card">
    <div class="photo-head">
      <strong>ผลวิเคราะห์</strong>
      <span class="muted xsmall">AI ประมาณการ · อาจคลาดเคลื่อน</span>
    </div>
    <div class="photo-inputs">
      <input id="photo-name" maxlength="60" value="${esc(j.name)}" />
      <input id="photo-kcal" type="number" inputmode="numeric" min="1" max="5000" value="${j.kcal}" />
      <input id="photo-protein" type="number" inputmode="numeric" min="0" max="300" value="${j.protein}" />
    </div>
    <div class="photo-actions">
      <button class="btn primary" id="photo-add" type="button">เพิ่มลงมื้อนี้</button>
      <button class="btn ghost" id="photo-cancel" type="button">ยกเลิก</button>
    </div>
  </div>`;
}

async function lookupNutrition(name) {
  try {
    const j = await apiFetch('nutrition', { q: name });
    if (j && Number(j.kcal) > 0) {
      $('#food-kcal').value = Math.round(Number(j.kcal));
      if (Number(j.protein) > 0) $('#food-protein-input').value = Math.round(Number(j.protein));
      toast('ได้แคลอรี่จาก AI แล้ว แก้ไขได้ก่อนกดเพิ่ม');
      return true;
    }
  } catch (err) {
    /* ignore — ปล่อยให้ผู้ใช้กรอกเอง */
  }
  toast('ยังคำนวณไม่ได้ — ใส่แคลอรี่เองได้เลย');
  return false;
}

function updateBackendStatus() {
  const el = $('#backend-status');
  const base = getApiBase();
  if ($('#pf-apibase')) $('#pf-apibase').value = base;
  if (!base) {
    el.textContent = 'ยังไม่ตั้งค่า';
    el.className = 'pill muted';
    return;
  }
  el.textContent = 'กำลังตรวจสอบ…';
  el.className = 'pill muted';
  checkOnline().then((ok) => {
    el.textContent = ok ? 'เชื่อมต่อได้ ✓' : 'เชื่อมต่อไม่ได้';
    el.className = 'pill ' + (ok ? '' : 'warn');
  });
}

/* ---------------- render all ---------------- */
function renderAll() {
  renderShell();
  renderToday();
  renderFood();
  renderCardio();
  renderWeeklyStats();
  renderProfileHead();
  renderDateBars();
  if (currentTab === 'plan') renderPlan();
}

/* ---------------- navigation ---------------- */
function showPage(tab, opts = {}) {
  if (!TABS.includes(tab)) tab = 'today';
  currentTab = tab;
  $$('.page').forEach((p) => {
    p.hidden = p.dataset.page !== tab;
  });
  $$('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.nav === tab);
  });
  renderAll();
  if (tab === 'profile') {
    fillProfileForm();
    updateBackendStatus();
  }
  if (tab === 'cardio' && gpsMap) {
    setTimeout(() => {
      if (gpsMap) gpsMap.invalidateSize();
    }, 60);
  }
  if (!opts.silent) window.scrollTo({ top: 0, behavior: 'auto' });
  state.ui.lastTab = tab;
  saveState();
}

/* ---------------- actions ---------------- */
function setDate(iso) {
  const today = todayISO();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) iso = today;
  if (iso > today) iso = today;
  selectedDate = iso;
  renderDateBars();
  renderFood();
  renderCardio();
}

function addFood(name, kcal, protein, meal) {
  const mealId = MEALS.some((m) => m.id === meal) ? meal : selectedMeal;
  if (!name) return toast('ใส่ชื่ออาหารก่อนนะ');
  if (!(kcal > 0)) return toast('ใส่แคลอรี่มากกว่า 0');
  const log = ensureLog(selectedDate);
  log.food.unshift({
    id: uid(),
    name: String(name).slice(0, 60),
    kcal: clamp(Math.round(kcal), 1, 5000),
    protein: clamp(Math.round(protein || 0), 0, 300),
    meal: mealId,
  });
  saveState();
  renderAll();
  toast('เพิ่ม "' + String(name).slice(0, 40) + '" แล้ว');
}

function addMealSet(setId) {
  const set = mealSetById(setId);
  const totals = mealSetTotals(set);
  if (!totals.count) return toast('ชุดนี้ยังไม่มีรายการ');
  const log = ensureLog(selectedDate);
  MEALS.forEach((m) => {
    totals.byMeal[m.id].items.forEach((r) => {
      if (!(r.kcal > 0)) return;
      log.food.unshift({
        id: uid(),
        name: String(r.name).slice(0, 60),
        kcal: clamp(Math.round(r.kcal), 1, 5000),
        protein: clamp(Math.round(r.protein || 0), 0, 300),
        meal: m.id,
      });
    });
  });
  saveState();
  renderAll();
  toast('เพิ่มชุด ' + set.name + ' ' + totals.count + ' รายการ · ' + fmt(totals.kcal) + ' kcal');
}

function addCardio(name, met, minutes) {
  const weight = state.profile.weight;
  if (!(weight > 0)) return toast('กรอกน้ำหนักในโปรไฟล์ก่อนนะ');
  const mins = clamp(Math.round(minutes), 1, 300);
  const kcal = calcBurn(met, mins, weight);
  const log = ensureLog(selectedDate);
  log.cardio.unshift({ id: uid(), name: String(name).slice(0, 60), met, minutes: mins, kcal });
  saveState();
  renderAll();
  toast('เพิ่ม ' + name + ' ' + mins + ' นาที · เผา ' + fmt(kcal) + ' kcal');
}

/* บันทึกกิจกรรมที่วัดสด (GPS / ตัวจับเวลา) ลงวันนี้เสมอ */
function pushCardio(entry) {
  if (!entry || !entry.name) return;
  selectedDate = todayISO();
  const log = ensureLog(selectedDate);
  const item = {
    id: entry.id || uid(),
    name: String(entry.name).slice(0, 60),
    met: clamp(Number(entry.met) || 5, 1, 20),
    minutes: clamp(Math.round(entry.minutes) || 1, 1, 300),
    kcal: clamp(Math.round(entry.kcal) || 1, 1, 3000),
  };
  if (entry.detail) item.detail = String(entry.detail).slice(0, 80);
  if (Number(entry.distance) > 0) item.distance = clamp(Number(entry.distance), 0, 300);
  if (Number(entry.sets) > 0) item.sets = clamp(Math.round(Number(entry.sets)), 1, 999);
  if (Array.isArray(entry.route) && entry.route.length > 1) {
    item.route = entry.route
      .slice(0, 200)
      .map((p) => [roundCoord(p[0]), roundCoord(p[1])]);
  }
  log.cardio.unshift(item);
  saveState();
  renderAll();
}

function saveTodayWeight() {
  const input = $('#today-weight');
  const v = num(input.value);
  if (!(v >= 20 && v <= 400)) return toast('กรอกน้ำหนัก 20–400 กก.');
  const w = Math.round(v * 10) / 10;
  ensureLog(todayISO()).weight = w;
  state.profile.weight = w;
  saveState();
  renderAll();
  fillProfileForm();
  toast('บันทึกน้ำหนัก ' + w.toFixed(1) + ' กก. แล้ว');
}

function validateProfileData(d) {
  if (!(d.age >= 10 && d.age <= 100)) return 'อายุต้องอยู่ระหว่าง 10–100 ปี';
  if (!(d.height >= 100 && d.height <= 250)) return 'ส่วนสูงต้องอยู่ระหว่าง 100–250 ซม.';
  if (!(d.weight >= 20 && d.weight <= 400)) return 'น้ำหนักต้องอยู่ระหว่าง 20–400 กก.';
  if (!(d.goalWeight >= 20 && d.goalWeight <= 400)) return 'น้ำหนักเป้าหมายต้องอยู่ระหว่าง 20–400 กก.';
  if (!(d.weeks >= 1 && d.weeks <= 104)) return 'ระยะเวลาต้องอยู่ระหว่าง 1–104 สัปดาห์';
  return '';
}

function saveProfileFromForm() {
  const d = {
    name: $('#pf-name').value.trim().slice(0, 20),
    sex: $('#pf-sex').value === 'male' ? 'male' : 'female',
    age: Math.round(num($('#pf-age').value)),
    height: num($('#pf-height').value),
    weight: num($('#pf-weight').value),
    activity: ACTIVITY.some((a) => a.id === $('#pf-activity').value) ? $('#pf-activity').value : 'light',
    goalWeight: num($('#pf-goal').value),
    weeks: Math.round(num($('#pf-weeks').value)),
  };
  const err = validateProfileData(d);
  if (err) return toast(err);
  state.profile = { ...state.profile, ...d, name: d.name || 'คุณ' };
  saveState();
  renderAll();
  fillProfileForm();
  toast('บันทึกโปรไฟล์แล้ว');
}

function exportData() {
  try {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fitplan-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('ส่งออกข้อมูลแล้ว');
  } catch (err) {
    console.warn(err);
    toast('ส่งออกข้อมูลไม่สำเร็จ');
  }
}

/* ---------------- onboarding ---------------- */
let obStep = 1;

function obError(msg) {
  const el = $('#ob-error');
  el.textContent = msg;
  el.hidden = false;
}

function showObStep(n) {
  obStep = clamp(n, 1, 3);
  $$('.onboard-card .step').forEach((s) => {
    s.hidden = Number(s.dataset.step) !== obStep;
  });
  $$('.steps i').forEach((d) => {
    d.classList.toggle('active', Number(d.dataset.dot) <= obStep);
  });
  $('#ob-back').hidden = obStep === 1;
  $('#ob-next').hidden = obStep === 3;
  $('#ob-finish').hidden = obStep !== 3;
  $('#ob-error').hidden = true;
  if (obStep === 3) updateObPreview();
  const card = $('.onboard-card');
  if (card && $('#onboarding').scrollTop > 0) $('#onboarding').scrollTo({ top: 0 });
}

function obProfile() {
  const weight = num($('#ob-weight').value);
  return {
    name: $('#ob-name').value.trim().slice(0, 20) || 'คุณ',
    sex: $('#ob-sex').value === 'male' ? 'male' : 'female',
    age: Math.round(num($('#ob-age').value)),
    height: num($('#ob-height').value),
    weight,
    activity: $('#ob-activity').value,
    goalWeight: num($('#ob-goal').value),
    weeks: Math.round(num($('#ob-weeks').value)),
    startWeight: weight,
    createdAt: Date.now(),
  };
}

function validateObStep(step) {
  if (step === 1) {
    if (!$('#ob-name').value.trim()) return 'ใส่ชื่อเล่นก่อนนะ';
    const age = num($('#ob-age').value);
    if (!(age >= 10 && age <= 100)) return 'อายุต้องอยู่ระหว่าง 10–100 ปี';
  }
  if (step === 2) {
    const height = num($('#ob-height').value);
    const weight = num($('#ob-weight').value);
    if (!(height >= 100 && height <= 250)) return 'ส่วนสูงต้องอยู่ระหว่าง 100–250 ซม.';
    if (!(weight >= 20 && weight <= 400)) return 'น้ำหนักต้องอยู่ระหว่าง 20–400 กก.';
  }
  if (step === 3) {
    const goal = num($('#ob-goal').value);
    const weeks = num($('#ob-weeks').value);
    if (!(goal >= 20 && goal <= 400)) return 'น้ำหนักเป้าหมายต้องอยู่ระหว่าง 20–400 กก.';
    if (!(weeks >= 1 && weeks <= 104)) return 'ระยะเวลาต้องอยู่ระหว่าง 1–104 สัปดาห์';
  }
  return '';
}

function prefillGoal() {
  const weight = num($('#ob-weight').value);
  if (!$('#ob-goal').value && weight > 0) {
    $('#ob-goal').value = String(Math.max(20, Math.round((weight - 5) * 10) / 10));
  }
  if (!$('#ob-weeks').value) $('#ob-weeks').value = '16';
}

function updateObPreview() {
  const box = $('#ob-preview');
  const plan = calcPlan(obProfile());
  if (!plan.ok) {
    box.innerHTML = '<p class="muted xsmall" style="margin:0">กรอกข้อมูลให้ครบเพื่อดูแผนที่แนะนำ</p>';
    return;
  }

  let html = `<div class="kv"><span>เป้าหมายการกิน</span><strong>${fmt(plan.target)} kcal/วัน</strong></div>`;
  html += `<div class="kv"><span>อัตรา${plan.mode === 'gain' ? 'เพิ่ม' : 'ลด'}</span><strong>${plan.perWeek.toFixed(
    2
  )} กก./สัปดาห์</strong></div>`;
  html += `<div class="kv"><span>BMR / TDEE</span><strong>${fmt(plan.bmr)} / ${fmt(plan.tdee)}</strong></div>`;

  if (plan.capped) {
    html += `<div class="notice">เป้าแคลอรี่ถูกจำกัดขั้นต่ำที่ ${fmt(plan.floor)} kcal/วัน</div>`;
  }
  if (plan.mode === 'lose' && plan.ratePct > 1) {
    html += '<div class="notice red">อัตรานี้เร็วเกินไป — ลองเพิ่มระยะเวลา</div>';
  }
  box.innerHTML = html;
}

function nextObStep() {
  const err = validateObStep(obStep);
  if (err) return obError(err);
  if (obStep === 2) prefillGoal();
  showObStep(obStep + 1);
}

function finishOnboarding() {
  for (let s = 1; s <= 3; s++) {
    const err = validateObStep(s);
    if (err) {
      showObStep(s);
      return obError(err);
    }
  }
  const profile = obProfile();
  state = {
    profile,
    logs: {},
    ui: { onboarded: true, lastTab: 'today', lastDate: todayISO() },
  };
  selectedDate = todayISO();
  selectedMeal = mealForNow();
  currentTab = 'today';
  saveState();
  $('#onboarding').hidden = true;
  $('#app').hidden = false;
  fillProfileForm();
  showPage('today', { silent: true });
  toast('ยินดีต้อนรับ ' + profile.name);
}

function openOnboarding() {
  $('#app').hidden = true;
  $('#onboarding').hidden = false;
  $('#ob-error').hidden = true;
  showObStep(1);
}

function resetAll() {
  if (!confirm('ลบโปรไฟล์และข้อมูลทั้งหมด แล้วเริ่มสร้างโปรไฟล์ใหม่?')) return;
  try {
    if (storage) {
      storage.removeItem(STORE_KEY);
      storage.removeItem(LEGACY_KEY);
    }
  } catch (err) {
    console.warn(err);
  }
  state = freshState();
  selectedDate = todayISO();
  selectedMeal = mealForNow();
  currentTab = 'today';
  $('#onboard-form').reset();
  $('#ob-activity').value = 'light';
  openOnboarding();
  toast('ลบข้อมูลแล้ว');
}

/* ---------------- events ---------------- */
function fillSelects() {
  const options = ACTIVITY.map((a) => `<option value="${a.id}">${esc(a.label)}</option>`).join('');
  $('#ob-activity').innerHTML = options;
  $('#pf-activity').innerHTML = options;
  $('#ob-activity').value = 'light';

  $('#cardio-type').innerHTML = CARDIO_PRESETS.map(
    (c) => `<option value="${c.met}" data-name="${esc(c.name)}">${esc(c.name)} · MET ${c.met}</option>`
  ).join('');

  $('#cardio-chips').innerHTML = CARDIO_CHIPS.map((c) => {
    const preset = CARDIO_PRESETS.find((p) => p.name === c.name);
    return `<button class="chip" type="button" data-name="${esc(c.name)}" data-met="${
      preset ? preset.met : 5
    }" data-minutes="${c.minutes}">${esc(c.name)} · ${c.minutes} นาที</button>`;
  }).join('');
}

function bindEvents() {
  /* navigation + generic actions */
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      showPage(nav.dataset.nav);
      return;
    }

    const go = e.target.closest('[data-go]');
    if (go) {
      if (go.dataset.goMeal) selectedMeal = go.dataset.goMeal;
      showPage(go.dataset.go);
      return;
    }

    const mealTab = e.target.closest('[data-tab-meal]');
    if (mealTab) {
      selectedMeal = mealTab.dataset.tabMeal;
      renderFood();
      return;
    }

    const rec = e.target.closest('[data-add-rec]');
    if (rec) {
      const meal = rec.dataset.meal;
      const item = (RECS[meal] || [])[Number(rec.dataset.addRec)];
      if (item) addFood(item.name, item.kcal, item.protein, meal);
      return;
    }

    const setTab = e.target.closest('[data-meal-set]');
    if (setTab) {
      state.ui.mealSet = setTab.dataset.mealSet;
      saveState();
      renderMealPlan();
      return;
    }

    const setItem = e.target.closest('[data-add-set-item]');
    if (setItem) {
      const set = mealSetById(setItem.dataset.set);
      const meal = setItem.dataset.meal;
      const item = (mealSetItems(set)[meal] || [])[Number(setItem.dataset.addSetItem)];
      if (item) addFood(item.name, item.kcal, item.protein, meal);
      return;
    }

    const setAdd = e.target.closest('[data-add-set]');
    if (setAdd) {
      addMealSet(setAdd.dataset.addSet);
      return;
    }

    const del = e.target.closest('[data-del]');
    if (del) {
      const log = ensureLog(selectedDate);
      const arr = del.dataset.del === 'food' ? log.food : log.cardio;
      const idx = arr.findIndex((x) => x.id === del.dataset.id);
      if (idx > -1) {
        const removed = arr.splice(idx, 1)[0];
        saveState();
        renderAll();
        toast('ลบ "' + (removed ? removed.name : 'รายการ') + '" แล้ว');
      }
      return;
    }

    const routeBtn = e.target.closest('[data-route]');
    if (routeBtn) {
      openRouteModal(routeBtn.dataset.route);
      return;
    }

    if (e.target.closest('#route-close') || e.target.id === 'route-modal') {
      closeRouteModal();
      return;
    }

    const day = e.target.closest('[data-day]');
    if (day) {
      setDate(addDays(selectedDate, Number(day.dataset.day)));
      return;
    }

    const onlineAdd = e.target.closest('[data-online-add]');
    if (onlineAdd) {
      const item = searchResults[Number(onlineAdd.dataset.onlineAdd)];
      if (item) {
        if (Number(item.kcal) > 0) {
          addFood(item.name, Number(item.kcal), Number(item.protein) || 0, selectedMeal);
        } else {
          $('#food-name').value = item.name;
          $('#food-kcal').value = '';
          $('#food-protein-input').value = '';
          $('#food-kcal').focus();
          toast('กำลังหาข้อมูลแคลอรี่…');
          lookupNutrition(item.name);
        }
      }
      return;
    }

    if (e.target.closest('#photo-add')) {
      const name = $('#photo-name').value.trim();
      const kcal = num($('#photo-kcal').value);
      const protein = num($('#photo-protein').value);
      if (!name) return toast('ใส่ชื่ออาหารก่อนนะ');
      if (!(kcal > 0)) return toast('ใส่แคลอรี่มากกว่า 0');
      addFood(name, kcal, protein, selectedMeal);
      photoLoading(false);
      return;
    }

    if (e.target.closest('#photo-cancel')) {
      photoLoading(false);
      return;
    }

    if (e.target.closest('[data-today]')) {
      setDate(todayISO());
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.classList.contains('date-input')) setDate(e.target.value);
    if (e.target.id === 'gps-mode') {
      gps.mode = gpsMode();
      if (!gps.active) {
        $('#gps-hint').textContent =
          (gps.mode === 'walk'
            ? 'โหมดเดิน · '
            : gps.mode === 'run'
            ? 'โหมดวิ่ง · '
            : 'โหมดอัตโนมัติ · ') +
          'กดเริ่มแล้วเดินหรือวิ่งได้เลย — ระบบคำนวณระยะทาง เพซ และแคลอรี่ให้อัตโนมัติ';
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#route-modal').hidden) closeRouteModal();
  });

  /* food */
  $('#food-form').addEventListener('submit', (e) => {
    e.preventDefault();
    addFood(
      $('#food-name').value.trim(),
      num($('#food-kcal').value),
      num($('#food-protein-input').value),
      selectedMeal
    );
    e.target.reset();
    $('#food-name').focus();
  });

  /* cardio */
  $('#cardio-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const sel = $('#cardio-type');
    const opt = sel.selectedOptions[0];
    const minutes = clamp(Math.round(num($('#cardio-min').value)), 1, 300);
    $('#cardio-min').value = minutes;
    addCardio((opt && opt.dataset.name) || cardioName(num(sel.value)), num(sel.value), minutes);
  });
  $('#cardio-type').addEventListener('change', updateCardioPreview);
  $('#cardio-min').addEventListener('input', updateCardioPreview);
  $('#cardio-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    addCardio(chip.dataset.name, Number(chip.dataset.met), Number(chip.dataset.minutes));
  });

  /* GPS tracker */
  $('#gps-start').addEventListener('click', gpsStart);
  $('#gps-pause').addEventListener('click', () => (gps.paused ? gpsResume() : gpsPause()));
  $('#gps-stop').addEventListener('click', gpsStop);
  $('#gps-reset').addEventListener('click', gpsReset);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (gps.active && !gps.paused) gpsRequestWakeLock();
    if (gpsMap) gpsMap.invalidateSize();
    if (routeModalMap) routeModalMap.invalidateSize();
  });

  /* interval timer */
  $('#timer-start').addEventListener('click', timerStart);
  $('#timer-pause').addEventListener('click', timerTogglePause);
  $('#timer-stop').addEventListener('click', timerStop);
  $('#timer-presets').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-preset]');
    if (!chip) return;
    applyTimerPreset(TIMER_PRESETS[Number(chip.dataset.preset)]);
  });
  ['iv-sets', 'iv-work-min', 'iv-work-sec', 'iv-rest', 'timer-type'].forEach((id) => {
    const el = $('#' + id);
    el.addEventListener('input', () => {
      if (timer.state === 'idle' || timer.state === 'done') {
        timer.state = 'idle';
        renderTimer();
      }
    });
    el.addEventListener('change', () => {
      if (timer.state === 'idle' || timer.state === 'done') {
        timer.state = 'idle';
        renderTimer();
      }
    });
  });

  /* weight */
  $('#save-weight').addEventListener('click', saveTodayWeight);
  $('#today-weight').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveTodayWeight();
    }
  });

  /* profile */
  $('#profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    saveProfileFromForm();
  });

  /* import / export / reset */
  $('#btn-export').addEventListener('click', exportData);
  $('#btn-import').addEventListener('click', () => $('#import-file').click());
  $('#ob-import').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = normalizeImported(JSON.parse(await file.text()));
      if (!imported) return toast('ไฟล์ไม่ถูกต้องหรือข้อมูลไม่ครบ');
      if (!confirm('แทนที่โปรไฟล์และข้อมูลปัจจุบันด้วยข้อมูลจากไฟล์นี้?')) return;
      state = imported;
      saveState();
      selectedDate = todayISO();
      selectedMeal = mealForNow();
      currentTab = 'today';
      $('#onboarding').hidden = true;
      $('#app').hidden = false;
      fillProfileForm();
      showPage('today', { silent: true });
      toast('นำเข้าข้อมูลเรียบร้อย');
    } catch (err) {
      console.warn('นำเข้าข้อมูลไม่สำเร็จ', err);
      toast('อ่านไฟล์ไม่สำเร็จ');
    }
  });
  $('#btn-reset').addEventListener('click', resetAll);

  /* onboarding */
  $('#ob-next').addEventListener('click', nextObStep);
  $('#ob-back').addEventListener('click', () => showObStep(obStep - 1));
  $('#onboard-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (obStep < 3) return nextObStep();
    finishOnboarding();
  });
  ['ob-goal', 'ob-weeks', 'ob-weight', 'ob-height', 'ob-age', 'ob-sex', 'ob-activity'].forEach((id) => {
    $('#' + id).addEventListener('input', () => {
      $('#ob-error').hidden = true;
      if (obStep === 3) updateObPreview();
    });
    $('#' + id).addEventListener('change', () => {
      $('#ob-error').hidden = true;
      if (obStep === 3) updateObPreview();
    });
  });

  /* online search & photo */
  $('#search-btn').addEventListener('click', runSearch);
  $('#search-q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runSearch();
    }
  });
  $('#photo-btn').addEventListener('click', () => $('#photo-input').click());
  $('#photo-input').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (file) handlePhoto(file);
  });

  /* backend setting */
  $('#btn-save-apibase').addEventListener('click', () => {
    setApiBase($('#pf-apibase').value);
    toast(getApiBase() ? 'บันทึกลิงก์ backend แล้ว' : 'ล้างลิงก์ backend แล้ว');
    updateBackendStatus();
  });
  $('#btn-test-apibase').addEventListener('click', async () => {
    setApiBase($('#pf-apibase').value);
    updateBackendStatus();
    const ok = await checkOnline();
    toast(ok ? 'เชื่อมต่อ backend ได้ ✓' : 'เชื่อมต่อไม่ได้ — ตรวจลิงก์และการตั้งค่า');
  });

  /* responsive charts */
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (currentTab === 'plan') renderCharts();
    }, 160);
  });
}

/* ---------------- boot ---------------- */
function boot() {
  fillSelects();
  bindEvents();
  initActivityTools();

  if (!storage) $('#storage-note').hidden = false;

  if (state.ui.onboarded && state.profile.name) {
    $('#app').hidden = false;
    $('#onboarding').hidden = true;
    selectedDate = todayISO();
    selectedMeal = mealForNow();
    showPage(currentTab, { silent: true });
    if (currentTab === 'profile') fillProfileForm();
  } else {
    openOnboarding();
  }
}

boot();
