import * as path from 'path';
import { readSheet, Row } from './excelReader';
import type { ChannelData, YesNo } from './channelData';

/**
 * Social media channel list: only the platform, the group(s) and the channel link are needed.
 *
 * test-data/social-channels.xlsx — any of these layouts work:
 *   - one sheet per platform, named YouTube / Instagram / Twitter (or X), with columns Group + ChannelLink
 *   - one sheet with a Platform column
 *   - no platform at all: it is detected from the link (youtube.com, instagram.com, x.com / twitter.com)
 *
 * Every other Add Channel field is optional (column present = used, otherwise the default below).
 * Header names are matched loosely: "Channel Link", "Link", "URL" all mean the link.
 */
export const SOCIAL_CHANNEL_FILE =
  process.env.SOCIAL_CHANNEL_FILE ?? path.resolve(__dirname, '..', 'test-data', 'social-channels.xlsx');

export type Platform = 'youtube' | 'instagram' | 'twitter';
export const PLATFORMS: Platform[] = ['youtube', 'instagram', 'twitter'];

/** Values used when the list does not have the column (or the cell is blank). */
export const SOCIAL_DEFAULTS = {
  party: process.env.SOCIAL_DEFAULT_PARTY ?? 'Neutral',
  instagramPageType: 'Public', // Public: URL is typed. (Private = pick a page connected to the App.)
  status: 'Active' as const,
  considerKeywordsForStreaming: 'No' as YesNo,
  enableSchedule: 'Yes' as YesNo,
  enableEngagementUpdate: 'Yes' as YesNo,
};

/** Sheets that are never channel lists. */
const IGNORED_SHEETS = /^(instructions|groups|parties|locations|keywords|readme|notes)$/i;

const ALIASES: Record<string, string[]> = {
  execute: ['execute', 'run', 'add'],
  platform: ['platform', 'channeltype', 'type', 'socialmedia', 'media', 'source'],
  link: ['channellink', 'link', 'url', 'channelurl', 'links', 'channellinks', 'profilelink', 'pagelink', 'urlpagename', 'handle'],
  group: ['group', 'groups', 'groupname'],
  subGroup: ['subgroup', 'subgroups'],
  name: ['channelname', 'name', 'pagename', 'profilename'],
  party: ['party'],
  zone: ['zone'],
  parliament: ['parliament'],
  constituencies: ['constituencies', 'constituency'],
  keywords: ['keywords', 'keyword'],
  email: ['email'],
  phone: ['phone'],
  status: ['status'],
  pageType: ['pagetype'],
  considerKeywordsForStreaming: ['considerkeywordsforstreaming'],
  enableSchedule: ['enableschedule'],
  enableEngagementUpdate: ['enableengagementupdate'],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Reads a field from a row whatever the header is called. */
function field(row: Row, key: keyof typeof ALIASES): string {
  for (const header of Object.keys(row)) {
    if (ALIASES[key].includes(norm(header))) return (row[header] ?? '').trim();
  }
  return '';
}

export function platformFrom(value: string): Platform | undefined {
  const v = norm(value);
  if (!v) return undefined;
  if (/youtube|youtu/.test(v) || v === 'yt') return 'youtube';
  if (/instagram|insta/.test(v) || v === 'ig') return 'instagram';
  if (/twitter/.test(v) || v === 'x' || v === 'xcom' || v === 'tw') return 'twitter';
  return undefined;
}

function platformFromLink(link: string): Platform | undefined {
  const host = hostOf(link);
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return 'youtube';
  if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
  if (/(^|\.)(x\.com|twitter\.com)$/.test(host)) return 'twitter';
  return undefined;
}

function hostOf(link: string): string {
  try {
    return new URL(link).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/** Accepts full links, links without https://, and bare "@handle" values. */
export function normalizeLink(raw: string, platform: Platform | undefined): string {
  let link = raw.trim().replace(/\s+/g, '');
  if (!link) return '';
  if (/^@?[A-Za-z0-9_.-]+$/.test(link) && !/\.(com|be)$/i.test(link) && platform) {
    const handle = link.replace(/^@/, '');
    if (platform === 'youtube') return `https://www.youtube.com/@${handle}`;
    if (platform === 'instagram') return `https://www.instagram.com/${handle}`;
    return `https://x.com/${handle}`;
  }
  if (!/^https?:\/\//i.test(link)) link = `https://${link}`;
  return link;
}

/** Channel name from the link: youtube.com/@abc, x.com/abc, instagram.com/abc -> "abc". */
export function nameFromLink(link: string): string {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return link;
  }
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (!parts.length) return url.hostname.replace(/^www\./, '');
  const at = parts.find((p) => p.startsWith('@'));
  if (at) return at.slice(1);
  if (['c', 'user', 'channel'].includes(parts[0].toLowerCase()) && parts[1]) return parts[1];
  return parts[0];
}

/** Maps a group name to the exact spelling in the app (case / spacing differences are tolerated). */
function appGroupName(value: string, appGroups: string[]): string {
  const match = appGroups.find((g) => norm(g) === norm(value));
  return match ?? value;
}

function splitValues(value: string): string[] {
  return value
    .split(/[;\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function yesNo(value: string, fallback: YesNo): YesNo {
  if (!value) return fallback;
  if (/^(yes|y|true)$/i.test(value)) return 'Yes';
  if (/^(no|n|false)$/i.test(value)) return 'No';
  throw new Error(`expected Yes/No but got "${value}"`);
}

export interface SocialChannel extends ChannelData {
  platform: Platform;
  sheet: string;
}

let appGroupsCache: string[] | undefined;
function appGroups(): string[] {
  if (!appGroupsCache) {
    try {
      appGroupsCache = (require('../test-data/app-values.json').groups as string[]) ?? [];
    } catch {
      appGroupsCache = [];
    }
  }
  return appGroupsCache;
}

function toSocialChannel(row: Row): SocialChannel {
  const sheet = row.__sheet ?? '';
  const rowNumber = Number(row.__row);
  const where = `${path.basename(SOCIAL_CHANNEL_FILE)} › ${sheet} › row ${rowNumber}`;

  const rawLink = field(row, 'link');
  const declared = platformFrom(field(row, 'platform')) ?? platformFrom(sheet);
  const link = normalizeLink(rawLink, declared ?? platformFromLink(normalizeLink(rawLink, undefined)));
  const platform = declared ?? platformFromLink(link);

  const groups = splitValues(field(row, 'group')).map((g) => appGroupName(g, appGroups()));
  const missing = [!link && 'channel link', !groups.length && 'group', !platform && 'platform'].filter(Boolean);
  if (missing.length) {
    throw new Error(
      `${where}: missing ${missing.join(', ')}.` +
        (!platform ? ' Name the sheet YouTube / Instagram / Twitter, add a Platform column, or use a full link.' : ''),
    );
  }

  const linkPlatform = platformFromLink(link);
  if (linkPlatform && linkPlatform !== platform) {
    throw new Error(`${where}: link ${link} is a ${linkPlatform} link but the row is for ${platform}`);
  }

  const status = field(row, 'status');
  if (status && !/^(active|inactive)$/i.test(status)) throw new Error(`${where}: Status must be Active/Inactive`);
  const pageType = field(row, 'pageType');

  try {
    return {
      platform: platform!,
      sheet,
      rowNumber,
      testCaseId: `${sheet || platform}-R${rowNumber}`,
      channelType: platform!, // option text in the Channel Type dropdown
      pageType:
        platform === 'instagram'
          ? ['Public', 'Private', 'Profiles'].find((p) => norm(p) === norm(pageType)) ?? SOCIAL_DEFAULTS.instagramPageType
          : '',
      app: '',
      channelName: field(row, 'name') || nameFromLink(link),
      url: link,
      party: field(row, 'party') || SOCIAL_DEFAULTS.party,
      zone: field(row, 'zone'),
      parliament: field(row, 'parliament'),
      constituencies: field(row, 'constituencies'),
      groups,
      subGroups: splitValues(field(row, 'subGroup')),
      keywords: field(row, 'keywords').split(/[;\n]/).map((s) => s.trim()).filter(Boolean),
      email: field(row, 'email'),
      phone: field(row, 'phone'),
      status: status ? (/^active$/i.test(status) ? 'Active' : 'Inactive') : SOCIAL_DEFAULTS.status,
      considerKeywordsForStreaming: yesNo(field(row, 'considerKeywordsForStreaming'), SOCIAL_DEFAULTS.considerKeywordsForStreaming),
      enableSchedule: yesNo(field(row, 'enableSchedule'), SOCIAL_DEFAULTS.enableSchedule),
      enableEngagementUpdate: yesNo(field(row, 'enableEngagementUpdate'), SOCIAL_DEFAULTS.enableEngagementUpdate),
    };
  } catch (err) {
    throw new Error(`${where}: ${(err as Error).message}`);
  }
}

/**
 * Loads every channel row from every sheet of the workbook (Execute = No rows are skipped).
 * PLATFORM=youtube,instagram limits the run to some platforms. The same link listed twice is added once.
 */
export function loadSocialChannels(): SocialChannel[] {
  const only = (process.env.PLATFORM ?? '')
    .split(',')
    .map((p) => platformFrom(p))
    .filter(Boolean) as Platform[];

  const rows = readSheet(SOCIAL_CHANNEL_FILE, '*').filter(
    (r) => !IGNORED_SHEETS.test(r.__sheet ?? '') && !/^(no|n|false)$/i.test(field(r, 'execute')),
  );

  const seen = new Set<string>();
  const channels: SocialChannel[] = [];
  for (const row of rows) {
    const channel = toSocialChannel(row);
    if (only.length && !only.includes(channel.platform)) continue;
    const key = `${channel.platform}|${channel.url.toLowerCase().replace(/\/+$/, '').replace('://www.', '://')}`;
    if (seen.has(key)) {
      // Workers re-load this file; only warn once (in the main process).
      if (process.env.TEST_WORKER_INDEX === undefined) console.warn(`Skipping duplicate ${channel.platform} link ${channel.url} (${channel.sheet} row ${channel.rowNumber})`);
      continue;
    }
    seen.add(key);
    channels.push(channel);
  }
  return channels;
}
