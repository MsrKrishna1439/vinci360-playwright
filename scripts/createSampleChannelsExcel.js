// Generates test-data/channels.xlsx: a sample data sheet plus an Instructions sheet.
// Run: node scripts/createSampleChannelsExcel.js   (overwrites the existing file)
const ExcelJS = require('exceljs');
const path = require('path');

const columns = [
  ['Execute', 10, 'Yes / No. No = skip this row'],
  ['TestCaseId', 12, 'Any id, shown in the test name'],
  ['ChannelType', 14, 'REQUIRED. facebook / instagram / news / twitter / youtube'],
  ['PageType', 12, 'facebook / instagram only: Public / Private / Profiles'],
  ['App', 16, 'facebook / instagram only: exact text in the App dropdown (e.g. JP App)'],
  ['ChannelName', 30, 'REQUIRED. {{timestamp}} is replaced with the run time to keep names unique'],
  ['URL', 42, 'REQUIRED. youtube / twitter / news: the URL to type. facebook / instagram: exact page name from the URL / Page Name dropdown'],
  ['Party', 14, 'REQUIRED. BJP(AP) / JANASENA / Neutral / TDP / YSRCP'],
  ['Zone', 14, 'Optional. Zone 1 ... Zone 5'],
  ['Parliament', 16, 'Optional. Exact dropdown text (loads after Zone)'],
  ['Constituencies', 18, 'Optional. Exact dropdown text (loads after Parliament)'],
  ['Group', 20, 'REQUIRED. One or more group names, separated by ; (e.g. _Adhoc; General(M))'],
  ['SubGroup', 20, 'Optional. One or more, separated by ; (list loads after Group is chosen)'],
  ['Keywords', 24, 'Optional. One or more keywords, separated by ; (e.g. 100YearsOfNTR)'],
  ['Email', 24, 'Optional'],
  ['Phone', 14, 'Optional. Typed as text (format the column as Text to keep leading zeros)'],
  ['Status', 10, 'Active / Inactive (blank = Inactive)'],
  ['ConsiderKeywordsForStreaming', 14, 'Yes / No (blank = No)'],
  ['EnableSchedule', 12, 'Yes / No (blank = No)'],
  ['EnableEngagementUpdate', 14, 'Yes / No (blank = No)'],
];

// Real dropdown values read from the live Add Channel form (parties, zone > parliament > constituency,
// groups > sub groups, keywords). Every dummy value below is picked from these lists, so it exists in the app.
const app = require('../test-data/app-values.json');

const DUMMY_COUNT = Number(process.env.DUMMY_COUNT || 15);
const types = ['youtube', 'twitter', 'news']; // facebook/instagram need a real page from the app's dropdown
const urlFor = {
  youtube: (n) => `https://www.youtube.com/@dummychannel${n}`,
  twitter: (n) => `https://x.com/dummyhandle${n}`,
  news: (n) => `https://dummynews${n}.example.com`,
};
const pick = (arr, i) => arr[i % arr.length];
const zones = Object.keys(app.zones);
const groupsWithSubs = Object.keys(app.subGroups);
// Skip near-duplicate values (e.g. "mangalagiri" / "Mangalagiri") so every pick is unambiguous.
const unique = (arr) => arr.filter((v) => arr.filter((x) => x.toLowerCase() === v.toLowerCase()).length === 1);
const keywords = unique(app.keywords).filter((k) => !/[;,]/.test(k));

function dummyRow(i) {
  const n = String(i + 1).padStart(2, '0');
  const type = pick(types, i);
  const row = {
    Execute: 'Yes',
    TestCaseId: `DUMMY${n}`,
    ChannelType: type,
    PageType: '',
    App: '',
    ChannelName: `Dummy ${type} ${n} {{timestamp}}`,
    URL: urlFor[type](n),
    Party: pick(app.parties, i),
    Zone: '', Parliament: '', Constituencies: '',
    Group: '', SubGroup: '', Keywords: '',
    Email: i % 2 === 0 ? `dummy${n}@example.com` : '',
    Phone: i % 2 === 0 ? `90000000${n}` : '',
    Status: i % 3 === 2 ? 'Inactive' : 'Active',
    ConsiderKeywordsForStreaming: i % 2 === 0 ? 'Yes' : 'No',
    EnableSchedule: i % 3 === 0 ? 'Yes' : 'No',
    EnableEngagementUpdate: i % 4 === 0 ? 'No' : 'Yes',
  };

  // Location: rows 1,2 of every 3 get a location; depth varies (zone / +parliament / +constituency).
  if (i % 3 !== 2) {
    const zone = pick(zones, i);
    row.Zone = zone;
    if (i % 4 !== 1) {
      const parliaments = Object.keys(app.zones[zone]);
      const parliament = pick(parliaments, i * 2 + 1);
      row.Parliament = parliament;
      if (i % 2 === 0) row.Constituencies = pick(unique(app.zones[zone][parliament]), i + 3);
    }
  }

  // Groups: alternate between a group with a sub group, two groups, and a single plain group.
  if (i % 3 === 0) {
    const g = pick(groupsWithSubs, i);
    row.Group = g;
    row.SubGroup = pick(app.subGroups[g], i);
  } else if (i % 3 === 1) {
    const plain = app.groups.filter((g) => !groupsWithSubs.includes(g));
    row.Group = `${pick(plain, i)}; ${pick(plain, i + 5)}`;
  } else {
    row.Group = pick(app.groups, i * 7);
  }

  // Keywords on two of every three rows (1 or 2 keywords).
  if (i % 3 !== 1) {
    const k1 = pick(keywords, i * 11 + 4);
    const k2 = pick(keywords, i * 17 + 9);
    row.Keywords = i % 2 === 0 && k1 !== k2 ? `${k1}; ${k2}` : k1;
  }
  return row;
}

const rows = [
  // Your real channel (from the screenshot)
  {
    Execute: 'Yes', TestCaseId: 'TC01', ChannelType: 'youtube', PageType: '', App: '',
    ChannelName: 'SDETPavan', URL: 'https://www.youtube.com/@sdetpavan', Party: 'Neutral',
    Zone: '', Parliament: '', Constituencies: '', Group: 'Influencers(M)', SubGroup: '', Keywords: '',
    Email: '', Phone: '', Status: 'Active', ConsiderKeywordsForStreaming: 'No', EnableSchedule: 'Yes', EnableEngagementUpdate: 'Yes',
  },
  ...Array.from({ length: DUMMY_COUNT }, (_, i) => dummyRow(i)),
  // facebook example: needs a real page name from the app's "URL / Page Name" dropdown before it can run
  {
    Execute: 'No', TestCaseId: 'FB01', ChannelType: 'facebook', PageType: 'Public', App: 'JP App',
    ChannelName: 'Dummy facebook {{timestamp}}', URL: '<page name from dropdown>', Party: 'JANASENA',
    Zone: 'Zone 2', Parliament: '', Constituencies: '', Group: '_Adhoc; General(M)', SubGroup: '', Keywords: '',
    Email: 'fb@example.com', Phone: '', Status: 'Active', ConsiderKeywordsForStreaming: 'No', EnableSchedule: 'Yes', EnableEngagementUpdate: 'No',
  },
];

(async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Channels', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = columns.map(([header, width]) => ({ header, key: header, width, style: { numFmt: '@' } }));
  rows.forEach((r) => ws.addRow(r)); // rows are objects keyed by column header
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6C63C7' } };
  columns.forEach(([name], i) => {
    const required = ['ChannelType', 'ChannelName', 'URL', 'Party', 'Group'].includes(name);
    if (required) ws.getRow(1).getCell(i + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9534F' } };
  });

  // Dropdown validation for fixed-value columns (rows 2-500)
  const lists = {
    Execute: '"Yes,No"',
    PageType: '"Public,Private,Profiles"',
    Party: '"BJP(AP),JANASENA,Neutral,TDP,YSRCP"',
    Zone: '"Zone 1,Zone 2,Zone 3,Zone 4,Zone 5"',
    ChannelType: '"facebook,instagram,news,twitter,youtube"',
    Status: '"Active,Inactive"',
    ConsiderKeywordsForStreaming: '"Yes,No"',
    EnableSchedule: '"Yes,No"',
    EnableEngagementUpdate: '"Yes,No"',
  };
  columns.forEach(([name], i) => {
    if (!lists[name]) return;
    const col = ws.getColumn(i + 1).letter;
    for (let r = 2; r <= 500; r++) {
      ws.getCell(`${col}${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: [lists[name]] };
    }
  });

  const info = wb.addWorksheet('Instructions');
  info.columns = [{ header: 'Column', key: 'c', width: 30 }, { header: 'What to enter', key: 'd', width: 90 }];
  info.getRow(1).font = { bold: true };
  columns.forEach(([name, , desc]) => info.addRow({ c: name, d: desc }));
  info.addRow({});
  info.addRow({ c: 'Note', d: 'Dropdown values must match the text shown in the app exactly. Red headers are required.' });
  info.addRow({ c: 'Valid values', d: 'See sheets Locations, Groups and Keywords (read from the live app).' });

  // Reference sheets with every valid value
  const bold = (s) => { s.getRow(1).font = { bold: true }; s.views = [{ state: 'frozen', ySplit: 1 }]; };
  const loc = wb.addWorksheet('Locations');
  loc.columns = [{ header: 'Zone', width: 10 }, { header: 'Parliament', width: 18 }, { header: 'Constituencies', width: 28 }];
  for (const z of zones) for (const p of Object.keys(app.zones[z])) for (const c of app.zones[z][p]) loc.addRow([z, p, c]);
  bold(loc);
  const grp = wb.addWorksheet('Groups');
  grp.columns = [{ header: 'Group', width: 24 }, { header: 'SubGroup', width: 30 }];
  for (const g of app.groups) {
    const subs = app.subGroups[g] || [''];
    for (const s of subs) grp.addRow([g, s]);
  }
  bold(grp);
  const kw = wb.addWorksheet('Keywords');
  kw.columns = [{ header: 'Keyword', width: 40 }];
  app.keywords.forEach((k) => kw.addRow([k]));
  bold(kw);
  const pt = wb.addWorksheet('Parties');
  pt.columns = [{ header: 'Party', width: 14 }];
  app.parties.forEach((p) => pt.addRow([p]));
  bold(pt);

  const out = path.resolve(__dirname, '..', 'test-data', 'channels.xlsx');
  await wb.xlsx.writeFile(out);
  console.log('Wrote', out);
})();
