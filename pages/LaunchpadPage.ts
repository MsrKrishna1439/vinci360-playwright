import { Page, Locator, expect } from '@playwright/test';

export class LaunchpadPage {
  readonly page: Page;
  readonly title: Locator;
  readonly cmDashboardCard: Locator;
  readonly settingsIcon: Locator;
  readonly settingsShortcutsHeader: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByText('Launchpad', { exact: true });
    this.cmDashboardCard = page.getByText('CM Dashboard', { exact: true });

    // Gear icon in the header (Image 1). It has no visible text, so try an
    // accessible name / title first, then common icon classes.
    // If this doesn't match, right-click the gear > Inspect and put the exact selector here.
    this.settingsIcon = page
      .getByRole('button', { name: /settings/i })
      .or(page.getByRole('link', { name: /settings/i }))
      .or(page.locator('[title*="Settings" i], [aria-label*="Settings" i]'))
      .or(page.locator('i[class*="setting"], i[class*="gear"], i[class*="cog"]').locator('..'))
      .first();

    // "Settings / Shortcuts" dropdown (Image 2)
    // The header has 3 dropdowns that each contain "Shortcuts"; only the open one is visible.
    this.settingsShortcutsHeader = page.getByText('Shortcuts', { exact: true }).locator('visible=true').first();
  }

  async verifyLoaded() {
    await expect(this.title).toBeVisible();
    await expect(this.cmDashboardCard).toBeVisible();
  }

  async openSettingsMenu() {
    await this.settingsIcon.click();
    await expect(this.settingsShortcutsHeader).toBeVisible();
  }

  async openSettingsShortcut(name: string) {
    await this.openSettingsMenu();
    await this.page.getByText(name, { exact: true }).locator('visible=true').first().click();
  }
}
