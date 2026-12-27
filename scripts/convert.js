const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const INPUT_XLSX = path.resolve('xlsx/kal.xlsx');
const OUTPUT_JSON = path.resolve('json/kal.json');

function argbToHex(colorObj) {
  if (!colorObj) return null;
  if (colorObj.argb) {
    const raw = String(colorObj.argb).toUpperCase();
    const hex = raw.length === 8 ? raw.slice(2) : raw;
    if (hex === '000000') return null;
    return `#${hex}`;
  }
  return null;
}

function isRedHex(hex) {
  if (!hex) return false;
  const h = hex.replace('#', '').toLowerCase();
  if (h.length !== 6) return false;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  // Merah pekat ATAU merah pastel Google Sheets/Excel (#F4CCCC)
  const strongRed = r >= 180 && g <= 95 && b <= 95;
  const pastelRed = r >= 200 && g <= 215 && b <= 215 && (r - g) >= 25;
  return strongRed || pastelRed;
}

function isRedFill(fill) {
  if (!fill || fill.type !== 'pattern' || fill.pattern === 'none') return false;
  const fg = fill.fgColor;
  if (!fg) return false;

  const hex = argbToHex(fg);
  if (isRedHex(hex)) return true;

  // Fallback jika pakai theme color merah (biasanya theme 5/6 dengan tint != 0)
  if (typeof fg.theme === 'number' && (fg.theme === 5 || fg.theme === 6)) {
    return true;
  }
  return false;
}

function formatDateValue(val) {
  if (!val) return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'object' && val.result) {
    return formatDateValue(val.result);
  }
  return String(val).trim().slice(0, 10);
}

function cellText(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if (val.result !== undefined) return String(val.result).trim();
    if (Array.isArray(val.richText)) {
      return val.richText.map(t => t.text || '').join('').trim();
    }
    if (val.text !== undefined) return String(val.text).trim();
  }
  return String(val).trim();
}

function packCell(cell) {
  const val = cellText(cell.value);
  const bg = (cell.fill && cell.fill.type === 'pattern' && cell.fill.pattern !== 'none')
    ? argbToHex(cell.fill.fgColor)
    : null;
  const color = cell.font ? argbToHex(cell.font.color) : null;
  const bold = Boolean(cell.font && cell.font.bold);
  return { val, bg, color, bold };
}

async function main() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(INPUT_XLSX);
  const sheet = workbook.worksheets[0];

  const data = [];

  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return; // Lewati header

    const tglCell = row.getCell(1);
    const tglStr = formatDateValue(tglCell.value);
    if (!tglStr) return;

    const ketCell = packCell(row.getCell(6));
    const redByFill = isRedFill(tglCell.fill);
    const redByFont = isRedHex(argbToHex(tglCell.font && tglCell.font.color));
    const redByKet = /\b(libur|merah|cuti bersama|nasional)\b/i.test(ketCell.val);
    const isRed = redByFill || redByFont || redByKet;

    const tglPacked = packCell(tglCell);
    tglPacked.val = tglStr;
    if (isRed && !tglPacked.bg) {
      tglPacked.bg = '#F4CCCC';
    }

    data.push({
      baris: rowNumber,
      tanggal: tglPacked,
      libur: isRed,
      A: packCell(row.getCell(2)),
      B: packCell(row.getCell(3)),
      C: packCell(row.getCell(4)),
      D: packCell(row.getCell(5)),
      keterangan: ketCell,
    });
  });

  fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true });
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify({ data }, null, 2), 'utf8');
  console.log(`Sukses export ${data.length} baris ke ${OUTPUT_JSON}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});