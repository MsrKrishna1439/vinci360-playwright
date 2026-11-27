import { test as base, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

export const AUTH_DIR = path.resolve(__dirname, '..', '.auth');
export const STORAGE_STATE = path.join(AUTH_DIR, 'state.json'); // cookies + localStorage
export const SESSION_STORAGE = path.join(AUTH_DIR, 'session.json'); // sessionStorage (auth_token, client_id, ...)
export const KEYWORDS_CACHE = path.join(AUTH_DIR, 'keywords.json'); // keywords/all/ response from this run's setup
export const KEYWORDS_URL = /\/accountsapi\/client\/[^/]+\/keywords\/all\/?(\?|$)/;

/**
 * `test` with the logged-in session from tests/auth.setup.ts:
 *  - restores sessionStorage before the app's scripts run, so pages open already logged in;
 *  - answers the slow keywords/all/ request (~15-25s) from the copy saved at the start of this run.
 */
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    if (fs.existsSync(SESSION_STORAGE)) {
      const session = fs.readFileSync(SESSION_STORAGE, 'utf8');
      await page.addInitScript((data: string) => {
        if (window.location.hostname && !sessionStorage.getItem('auth_token')) {
          for (const [k, v] of Object.entries(JSON.parse(data) as Record<string, string>)) {
            sessionStorage.setItem(k, v);
          }
        }
      }, session);
    }

    if (fs.existsSync(KEYWORDS_CACHE)) {
      const body = fs.readFileSync(KEYWORDS_CACHE, 'utf8');
      const origin = new URL(baseURL ?? 'https://app.vinci360.com').origin;
      await page.route(KEYWORDS_URL, (route) =>
        route.request().method() === 'GET'
          ? route.fulfill({
              status: 200,
              contentType: 'application/json',
              headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
              body,
            })
          : route.continue(),
      );
    }

    await use(page);
  },
});

export { expect };
