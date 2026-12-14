'use strict';

/* ==========================================================
   รวมทุกอย่างเป็นไฟล์เดียว: node build.js  →  FitPlan.html
   เปิด FitPlan.html ด้วยการดับเบิลคลิกได้เลย ไม่ต้องใช้เซิร์ฟเวอร์
   ========================================================== */

const fs = require('fs');
const path = require('path');

const dir = __dirname;
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'styles.css'), 'utf8');
const js = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');
const data = fs.readFileSync(path.join(dir, 'fatnever-data.js'), 'utf8');

const cssTag = '<link rel="stylesheet" href="styles.css" />';
const jsTag = '<script src="app.js"></script>';
const dataTag = '<script src="fatnever-data.js"></script>';

if (!html.includes(cssTag) || !html.includes(jsTag) || !html.includes(dataTag)) {
  console.error('ไม่พบ tag สำหรับแทนที่ (styles.css / app.js / fatnever-data.js)');
  process.exit(1);
}
if (css.includes('</style>') || js.includes('</script>') || data.includes('</script>')) {
  console.error('เนื้อหามีแท็กปิดที่ชนกัน ไม่สามารถรวมไฟล์ได้');
  process.exit(1);
}

let out = html
  .replace(cssTag, () => '<style>\n' + css + '\n</style>')
  .replace(dataTag, () => '<script>\n' + data + '\n</script>')
  .replace(jsTag, () => '<script>\n' + js + '\n</script>');

/* ฝังรูปสินค้าทั้งหมดเป็น base64 เพื่อให้ไฟล์เดียวเปิดได้แบบออฟไลน์ */
const refs = [...new Set((out.match(/images\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp)/g) || []))];
for (const ref of refs) {
  const file = path.join(dir, ref);
  if (!fs.existsSync(file)) {
    console.error('ไม่พบรูปภาพ: ' + ref);
    process.exit(1);
  }
  const ext = path.extname(file).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const data = 'data:' + mime + ';base64,' + fs.readFileSync(file).toString('base64');
  out = out.split(ref).join(data);
}

const target = path.join(dir, 'FitPlan.html');
fs.writeFileSync(target, out, 'utf8');
console.log(
  'สร้าง FitPlan.html สำเร็จ (' +
    Math.round(Buffer.byteLength(out, 'utf8') / 1024) +
    ' KB, ฝังรูป ' +
    refs.length +
    ' รูป)'
);
