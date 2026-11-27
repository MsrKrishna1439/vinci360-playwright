// Usage: node excelToJson.js <file.xlsx> <sheetName | *>
// Prints the sheet as a JSON array of { header: value } objects (all values as strings).
// With "*" every sheet is read and each row also gets __sheet (the sheet name).
// Called synchronously from excelReader.ts so tests can be generated per Excel row.
const ExcelJS = require('exceljs');

function cellText(cell) {
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((r) => r.text).join('');
    if ('text' in v) return String(v.text ?? ''); // hyperlink
    if ('result' in v) return String(v.result ?? ''); // formula
  }
  return String(v);
}

function readRows(sheet) {
  const headers = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col] = cellText(cell).trim();
  });

  const rows = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const obj = { __row: String(rowNumber) };
    let hasValue = false;
    headers.forEach((header, col) => {
      if (!header) return;
      const value = cellText(row.getCell(col)).trim();
      if (value) hasValue = true;
      obj[header] = value;
    });
    if (hasValue) rows.push(obj);
  });
  return rows;
}

(async () => {
  const [, , filePath, sheetName] = process.argv;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  if (sheetName === '*') {
    const all = workbook.worksheets.flatMap((s) => readRows(s).map((r) => ({ __sheet: s.name, ...r })));
    process.stdout.write(JSON.stringify(all));
    return;
  }

  const sheet = workbook.getWorksheet(sheetName);
  if (!sheet) {
    const names = workbook.worksheets.map((s) => s.name).join(', ');
    throw new Error(`Sheet "${sheetName}" not found in ${filePath}. Available: ${names}`);
  }
  process.stdout.write(JSON.stringify(readRows(sheet)));
})().catch((err) => {
  process.stderr.write(String(err && err.message ? err.message : err));
  process.exit(1);
});
