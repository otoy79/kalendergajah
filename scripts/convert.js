const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

// Helper untuk mengubah format warna Excel (ARGB / Theme) ke Hex CSS
function getHexColor(colorObj) {
  if (!colorObj) return null;
  if (colorObj.argb) {
    // Format ARGB Excel biasanya 8 karakter (contoh: FFFF0000 -> #FF0000)
    return '#' + colorObj.argb.slice(-6);
  }
  return null;
}

async function convertXlsxToJson() {
  const inputPath = path.join(__dirname, '../xlsx/kal.xlsx');
  const outputDir = path.join(__dirname, '../json');
  const outputPath = path.join(outputDir, 'kal.json');

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(inputPath);

  const worksheet = workbook.worksheets[0]; // Ambil sheet pertama
  const hasil = [];

  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    // Lewati baris header (baris 1: Tanggal, A, B, C, D, Keterangan)
    if (rowNumber === 1) return;

    const ambilSel = (colIndex) => {
      const cell = row.getCell(colIndex);
      let nilai = cell.text ? cell.text.trim() : '';

      // Jika Tanggal berupa objek Date, format ke YYYY-MM-DD
      if (colIndex === 1 && cell.value instanceof Date) {
        nilai = cell.value.toISOString().split('T')[0];
      }

      const bg = cell.fill && cell.fill.fgColor ? getHexColor(cell.fill.fgColor) : null;
      const color = cell.font && cell.font.color ? getHexColor(cell.font.color) : null;
      const bold = cell.font ? Boolean(cell.font.bold) : false;

      return {
        val: nilai,
        bg: bg,
        color: color,
        bold: bold
      };
    };

    hasil.push({
      baris: rowNumber,
      tanggal: ambilSel(1),    // Kolom A: Tanggal
      A: ambilSel(2),          // Kolom B: Group A
      B: ambilSel(3),          // Kolom C: Group B
      C: ambilSel(4),          // Kolom D: Group C
      D: ambilSel(5),          // Kolom E: Group D
      keterangan: ambilSel(6)  // Kolom F: Keterangan
    });
  });

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputData = {
    updatedAt: new Date().toISOString(),
    totalBaris: hasil.length,
    data: hasil
  };

  fs.writeFileSync(outputPath, JSON.stringify(outputData, null, 2), 'utf8');
  console.log(`Sukses! ${hasil.length} baris berhasil dikonversi ke json/kal.json`);
}

convertXlsxToJson().catch((err) => {
  console.error('Gagal konversi:', err);
  process.exit(1);
});
