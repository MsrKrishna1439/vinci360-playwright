import * as path from 'path';
import { readSheet, splitList, Row } from './excelReader';

export const CHANNEL_DATA_FILE =
  process.env.CHANNEL_DATA_FILE ?? path.resolve(__dirname, '..', 'test-data', 'channels.xlsx');
export const CHANNEL_SHEET = process.env.CHANNEL_SHEET ?? 'Channels';

export type YesNo = 'Yes' | 'No';

export interface ChannelData {
  rowNumber: number; // Excel row number, for readable test titles
  testCaseId: string;
  channelType: string;
  pageType: string; // facebook / instagram only: Public | Private | Profiles
  app: string; // facebook / instagram only
  channelName: string;
  url: string;
  party: string;
  zone: string;
  parliament: string;
  constituencies: string;
  groups: string[];
  subGroups: string[];
  keywords: string[];
  email: string;
  phone: string;
  status: 'Active' | 'Inactive';
  considerKeywordsForStreaming: YesNo;
  enableSchedule: YesNo;
  enableEngagementUpdate: YesNo;
}

/** Column headers expected in the "Channels" sheet (row 1). */
export const CHANNEL_COLUMNS = [
  'Execute',
  'TestCaseId',
  'ChannelType',
  'PageType',
  'App',
  'ChannelName',
  'URL',
  'Party',
  'Zone',
  'Parliament',
  'Constituencies',
  'Group',
  'SubGroup',
  'Keywords',
  'Email',
  'Phone',
  'Status',
  'ConsiderKeywordsForStreaming',
  'EnableSchedule',
  'EnableEngagementUpdate',
] as const;

const RUN_ID = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

/** Replaces {{timestamp}} so the same sheet can be re-run without duplicate-name errors. */
function resolveTokens(value: string): string {
  return value.replace(/\{\{\s*timestamp\s*\}\}/gi, RUN_ID);
}

function yesNo(value: string, column: string, fallback: YesNo): YesNo {
  if (!value) return fallback;
  const v = value.toLowerCase();
  if (['yes', 'y', 'true'].includes(v)) return 'Yes';
  if (['no', 'n', 'false'].includes(v)) return 'No';
  throw new Error(`Column ${column}: expected Yes/No but got "${value}"`);
}

function status(value: string): 'Active' | 'Inactive' {
  if (!value) return 'Inactive';
  const v = value.toLowerCase();
  if (v === 'active') return 'Active';
  if (v === 'inactive') return 'Inactive';
  throw new Error(`Column Status: expected Active/Inactive but got "${value}"`);
}

function pageType(value: string): string {
  if (!value) return '';
  const match = ['Public', 'Private', 'Profiles'].find((p) => p.toLowerCase() === value.toLowerCase());
  if (!match) throw new Error(`Column PageType: expected Public/Private/Profiles but got "${value}"`);
  return match;
}

function toChannel(row: Row, rowNumber: number): ChannelData {
  const required = ['ChannelType', 'ChannelName', 'URL', 'Party', 'Group'] as const;
  const missing = required.filter((c) => !row[c]);
  if (missing.length) {
    throw new Error(`Excel row ${rowNumber}: required column(s) empty: ${missing.join(', ')}`);
  }
  return {
    rowNumber,
    testCaseId: row.TestCaseId || `Row${rowNumber}`,
    channelType: row.ChannelType.toLowerCase(),
    pageType: pageType(row.PageType ?? ''),
    app: row.App ?? '',
    channelName: resolveTokens(row.ChannelName),
    url: resolveTokens(row.URL),
    party: row.Party,
    zone: row.Zone ?? '',
    parliament: row.Parliament ?? '',
    constituencies: row.Constituencies ?? '',
    groups: splitList(row.Group),
    subGroups: splitList(row.SubGroup),
    keywords: splitList(row.Keywords),
    email: row.Email ?? '',
    phone: row.Phone ?? '',
    status: status(row.Status ?? ''),
    considerKeywordsForStreaming: yesNo(row.ConsiderKeywordsForStreaming ?? '', 'ConsiderKeywordsForStreaming', 'No'),
    enableSchedule: yesNo(row.EnableSchedule ?? '', 'EnableSchedule', 'No'),
    enableEngagementUpdate: yesNo(row.EnableEngagementUpdate ?? '', 'EnableEngagementUpdate', 'No'),
  };
}

/** Loads the rows marked Execute = Yes (blank Execute also counts as Yes). */
export function loadChannels(): ChannelData[] {
  return readSheet(CHANNEL_DATA_FILE, CHANNEL_SHEET)
    .filter((row) => !/^(no|n|false)$/i.test(row.Execute ?? ''))
    .map((row) => toChannel(row, Number(row.__row)));
}
