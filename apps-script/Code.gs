/**************************************************************
 * FitPlan — backend (Google Apps Script)
 * ใช้แทน server.js เพื่อให้เปิดใช้จากมือถือได้โดยไม่ต้องเปิด server
 *
 * วิธีตั้งค่า:
 *   1. สร้าง Google Sheet ใหม่
 *   2. แถวแรก (header) ใส่:  name | kcal | protein | image | category | meal
 *      (ดูตัวอย่างแถวใน foods-seed.csv)
 *   3. เปลี่ยนชื่อชีตเป็น "foods"
 *   4. เมนู Extensions → Apps Script → วางโค้ดนี้ทั้งหมดลงไป
 *   5. ตั้ง Script Properties:
 *        Project Settings → Script Properties → เพิ่ม GEMINI_API_KEY
 *   6. Deploy → New deployment → Web app
 *        - Execute as: Me
 *        - Who has access: Anyone
 *   7. คัดลอก URL (/exec) ไปวางในแอปที่หน้า โปรไฟล์ → backend ออนไลน์
 **************************************************************/

var GEMINI_MODEL = 'gemini-3.5-flash';

/* ---------------- entry ---------------- */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'health';
  try {
    if (action === 'health') return json({ ok: true, geminiConfigured: !!getKey() });
    if (action === 'search') return json({ items: search(String(e.parameter.q || '')) });
    if (action === 'nutrition') return json(nutrition(String(e.parameter.q || '')));
    return json({ error: 'unknown_action' });
  } catch (err) {
    return json({ error: 'server', message: String(err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'vision') return json(vision(body.image, body.mime));
    if (body.action === 'nutrition') return json(nutrition(String(body.q || '')));
    return json({ error: 'unknown_action' });
  } catch (err) {
    return json({ error: 'server', message: String(err) });
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getKey() {
  return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '';
}

function clamp(v, min, max) {
  v = Number(v) || 0;
  return Math.min(max, Math.max(min, v));
}

/* ---------------- search: Sheet + CP ---------------- */
function search(q) {
  q = String(q || '').trim().toLowerCase();
  if (!q) return [];

  var results = [];

  // 1) อาหารของตัวเองจาก Google Sheet (มีแคลอรี่จริง)
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('foods');
    if (sheet) {
      var rows = sheet.getDataRange().getValues();
      for (var i = 1; i < rows.length; i++) {
        var r = rows[i];
        var name = String(r[0] || '').trim();
        if (!name) continue;
        if (q && name.toLowerCase().indexOf(q) === -1) continue;
        results.push({
          name: name,
          kcal: Math.round(Number(r[1]) || 0),
          protein: Math.round(Number(r[2]) || 0),
          image: String(r[3] || '').trim(),
          category: String(r[4] || '').trim(),
          source: 'sheet',
        });
      }
    }
  } catch (err) {
    // ถ้าอ่านชีตไม่ได้ ให้ข้าม (ยังใช้ CP ได้)
  }

  // 2) สินค้า CP เพิ่มเติม (ชื่อ + รูปจริง)
  try {
    var cp = cpSearch(q);
    var existing = {};
    for (var j = 0; j < results.length; j++) existing[results[j].name.toLowerCase()] = true;
    for (var k = 0; k < cp.length; k++) {
      if (existing[cp[k].name.toLowerCase()]) continue;
      cp[k].kcal = 0;
      cp[k].protein = 0;
      cp[k].source = 'cp';
      results.push(cp[k]);
    }
  } catch (err) {
    // CP อาจโดน block — ไม่ fatal
  }

  return results.slice(0, 30);
}

function cpSearch(q) {
  var url = 'https://www.cpknowwhatyoueat.com/search?keyword=' + encodeURIComponent(q);
  var resp = UrlFetchApp.fetch(url, {
    method: 'get',
    muteHttpExceptions: true,
    followRedirects: true,
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (resp.getResponseCode() !== 200) return [];
  var html = resp.getContentText();
  var items = [];
  var blocks = html.split('product-item-thumb');
  blocks.shift();
  for (var b = 0; b < blocks.length; b++) {
    var block = blocks[b];
    var link = block.match(/href="https:\/\/www\.cpknowwhatyoueat\.com\/product\/(\d+)"/);
    var img = block.match(/background-image: url\('([^']+)'\)/);
    var name = block.match(/<span class="d-block h-40px">([\s\S]*?)<\/span>/);
    if (!link || !img || !name) continue;
    var nameText = name[1].replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
    if (!nameText) continue;
    items.push({ name: nameText, image: img[1], category: '', kcal: 0, protein: 0, source: 'cp' });
  }
  return items;
}

/* ---------------- Gemini: คำนวณแคลอรี่ตามชื่อ ---------------- */
function nutrition(q) {
  q = String(q || '').trim();
  if (!q) return { error: 'missing_query' };
  var key = getKey();
  if (!key) return { error: 'no_key', message: 'ยังไม่ได้ตั้ง GEMINI_API_KEY ใน Script Properties' };

  var prompt =
    'ให้ประมาณคุณค่าทางโภชนาการของอาหารที่ชื่อว่า "' + q + '" ตอบเป็น JSON ล้วนเท่านั้น ไม่มีข้อความอื่น ในรูปแบบ:\n' +
    '{"kcal":แคลอรี่ต่อ 1 หน่วยบริโภคหรือ 1 จาน,"protein":โปรตีนกรัม,"fat":ไขมันกรัม,"carbs":คาร์โบไฮเดรตกรัม}\n' +
    'ให้เป็นตัวเลขเต็ม ถ้าไม่แน่ใจให้ประมาณอย่างสมเหตุสมผล';

  var parsed = geminiText(prompt, key);
  if (!parsed) return { error: 'server', message: 'AI ตอบกลับในรูปแบบที่อ่านไม่ได้' };

  return {
    kcal: Math.round(clamp(parsed.kcal, 1, 5000)),
    protein: Math.round(clamp(parsed.protein, 0, 300)),
    fat: Math.round(clamp(parsed.fat, 0, 300)),
    carbs: Math.round(clamp(parsed.carbs, 0, 500)),
  };
}

/* ---------------- Gemini: ถ่ายรูปคำนวณแคลอรี่ ---------------- */
function vision(imageB64, mime) {
  var key = getKey();
  if (!key) return { error: 'no_key', message: 'ยังไม่ได้ตั้ง GEMINI_API_KEY ใน Script Properties' };
  if (!imageB64) return { error: 'no_image' };

  var prompt =
    'ดูรูปอาหารนี้ แล้วประมาณคุณค่าทางโภชนาการ ตอบเป็น JSON ล้วนเท่านั้น ไม่มีข้อความอื่น ในรูปแบบ:\n' +
    '{"name":"ชื่ออาหารภาษาไทย","kcal":จำนวนแคลอรี่รวมทั้งจานหรือทั้งมื้อที่เห็น,"protein":โปรตีนรวมเป็นกรัม}\n' +
    'kcal เป็นตัวเลขเต็ม (ถ้าเป็นหลายอย่างให้รวมทั้งมื้อ) protein เป็นตัวเลขเต็มเช่นกัน';

  var endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(GEMINI_MODEL) + ':generateContent?key=' + encodeURIComponent(key);
  var payload = {
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mime || 'image/jpeg', data: imageB64 } },
        ],
      },
    ],
    generationConfig: { response_mime_type: 'application/json', temperature: 0.2 },
  };

  var resp = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  var data = JSON.parse(resp.getContentText() || '{}');
  if (resp.getResponseCode() !== 200) {
    return { error: 'upstream', message: (data.error && data.error.message) || ('Gemini ' + resp.getResponseCode()) };
  }

  var parsed = geminiParse(data);
  if (!parsed) return { error: 'server', message: 'AI ตอบกลับในรูปแบบที่อ่านไม่ได้' };

  return {
    name: String(parsed.name || 'อาหาร').slice(0, 60),
    kcal: Math.round(clamp(parsed.kcal, 1, 5000)),
    protein: Math.round(clamp(parsed.protein, 0, 300)),
  };
}

/* ---------------- helpers ---------------- */
function geminiText(prompt, key) {
  var endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(GEMINI_MODEL) + ':generateContent?key=' + encodeURIComponent(key);
  var payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { response_mime_type: 'application/json', temperature: 0.2 },
  };
  var resp = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  if (resp.getResponseCode() !== 200) return null;
  return geminiParse(JSON.parse(resp.getContentText() || '{}'));
}

function geminiParse(data) {
  var text = '';
  var candidates = data.candidates || [];
  for (var i = 0; i < candidates.length; i++) {
    var parts = (candidates[i].content && candidates[i].content.parts) || [];
    for (var j = 0; j < parts.length; j++) text += parts[j].text || '';
  }
  text = String(text).trim();
  var start = text.indexOf('{');
  var end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch (err) {
    return null;
  }
}
