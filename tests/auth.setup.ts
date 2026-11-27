import { test as setup } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { LoginPage } from '../pages/LoginPage';
import { LaunchpadPage } from '../pages/LaunchpadPage';
import { ManageChannelsPage } from '../pages/ManageChannelsPage';
import { AUTH_DIR, STORAGE_STATE, SESSION_STORAGE, KEYWORDS_CACHE, KEYWORDS_URL } from '../fixtures/test';

setup.setTimeout(120_000);

// Logs in ONCE per run and saves the session. Every test reuses it instead of logging in again.
// The app keeps its auth token in sessionStorage, which Playwright's storageState does not save,
// so it is written to a separate file and restored by fixtures/test.ts.
setup('login once and save session', async ({ page }) => {
  const { VINCI_URL, VINCI_USERNAME, VINCI_PASSWORD } = process.env;
  if (!VINCI_URL || !VINCI_USERNAME || !VINCI_PASSWORD) {
    throw new Error('Set VINCI_URL, VINCI_USERNAME and VINCI_PASSWORD in .env');
  }

  const loginPage = new LoginPage(page);
  await loginPage.goto();
  // The login API sometimes answers 401 "not a valid user for this domain" for a valid user; retry.
  await loginPage.login(VINCI_USERNAME, VINCI_PASSWORD, 3);
  const launchpad = new LaunchpadPage(page);
  await launchpad.verifyLoaded();

  // Open Manage Channels once through the menu: the app stores the menu/permission info it needs
  // to show the Manage Channels tabs (localStorage "selectedChildmenu") only on this navigation.
  // The page also downloads all keywords (keywords/all/, ~15-25s). Save that response once so the
  // tests can answer it instantly from this run's copy (see fixtures/test.ts).
  const keywordsResponse = page.waitForResponse(
    (r) => KEYWORDS_URL.test(r.url()) && r.request().method() === 'GET' && r.ok(),
    { timeout: 90_000 },
  );
  await launchpad.openSettingsShortcut('Manage Channels');
  await new ManageChannelsPage(page).verifyLoaded();
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.writeFileSync(KEYWORDS_CACHE, await (await keywordsResponse).text());

  fs.mkdirSync(AUTH_DIR, { recursive: true });
  await page.context().storageState({ path: STORAGE_STATE });
  const session = await page.evaluate(() => JSON.stringify(sessionStorage));
  fs.writeFileSync(SESSION_STORAGE, session);
  console.log(`Session saved to ${path.relative(process.cwd(), AUTH_DIR)}`);
});
