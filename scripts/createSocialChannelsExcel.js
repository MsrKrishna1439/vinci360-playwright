// Generates test-data/social-channels.xlsx: one sheet per platform (YouTube / Instagram / Twitter)
// where you only enter Group + ChannelLink. Run: npm run excel:social   (will not overwrite unless --force)
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const app = require('../test-data/app-values.json');

const out = path.resolve(__dirname, '..', 'test-data', 'social-channels.xlsx');
if (fs.existsSync(out) && !process.argv.includes('--force')) {
  console.error(`${out} already exists (it may hold your channel list). Use --force to overwrite.`);
  process.exit(1);
}

const columns = [
  ['Execute', 10, 'Yes / No (blank = Yes). No = do not add this row'],
  ['Group', 26, 'REQUIRED. Group name exactly as in the app (dropdown). Several groups: separate with ;'],
  ['ChannelLink', 50, 'REQUIRED. Full channel link (https://...), link without https://, or just @handle'],
  ['ChannelName', 28, 'Optional. Blank = taken from the link (youtube.com/@abc -> abc)'],
  ['Party', 12, 'Optional. Blank = Neutral'],
  ['SubGroup', 20, 'Optional. Separate several with ;'],
];

// Example rows are Execute = No so nothing is added until you put your own list in.
const examples = {
  YouTube: [['No', 'Influencers(M)', 'https://www.youtube.com/@examplechannel', '', '']],
  Instagram: [['No', 'Media', 'https://www.instagram.com/examplepage', '', '']],
  Twitter: [['No', 'Supporter(M)', 'https://x.com/examplehandle', '', '']],
};

(async () => {
  const wb = new ExcelJS.Workbook();

  for (const [sheetName, rows] of Object.entries(examples)) {
    const ws = wb.addWorksheet(sheetName, { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = columns.map(([header, width]) => ({ header, key: header, width, style: { numFmt: '@' } }));
    rows.forEach((r) => ws.addRow(r));
    const header = ws.getRow(1);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.eachCell((cell, col) => {
      const required = ['Group', 'ChannelLink'].includes(columns[col - 1][0]);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: required ? 'FFD9534F' : 'FF6C63C7' } };
    });
    for (let r = 2; r <= 1000; r++) {
      ws.getCell(`A${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Yes,No"'] };
      // Pick from the list, but still allow typing several groups separated by ;
      ws.getCell(`B${r}`).dataValidation = {
        type: 'list', allowBlank: true, showErrorMessage: false, formulae: [`Groups!$A$2:$A$${app.groups.length + 1}`],
      };
      ws.getCell(`E${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${app.parties.join(',')}"`] };
    }
  }

  const info = wb.addWorksheet('Instructions');
  info.columns = [{ header: 'Column', key: 'c', width: 16 }, { header: 'What to enter', key: 'd', width: 100 }];
  info.getRow(1).font = { bold: true };
  columns.forEach(([name, , desc]) => info.addRow({ c: name, d: desc }));
  info.addRow({});
  info.addRow({ c: 'Sheets', d: 'Put each platform\'s channels on its sheet (YouTube / Instagram / Twitter). You can add more sheets; the platform comes from the sheet name, a Platform column, or the link.' });
  info.addRow({ c: 'Defaults', d: 'Party Neutral, Status Active, Instagram Page Type Public, Consider Keywords No, Enable Schedule Yes, Enable Engagement Update Yes. Add a column with the field name to override.' });
  info.addRow({ c: 'Run', d: 'npm run test:social  (DRY_RUN=true to only fill and check the form; PLATFORM=youtube to run one platform)' });

  const grp = wb.addWorksheet('Groups');
  grp.columns = [{ header: 'Group', width: 26 }];
  grp.getRow(1).font = { bold: true };
  app.groups.forEach((g) => grp.addRow([g]));

  await wb.xlsx.writeFile(out);
  console.log('Wrote', out);
})();
