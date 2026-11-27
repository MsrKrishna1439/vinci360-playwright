import { Page, Locator, expect } from '@playwright/test';
import type { ChannelData } from '../utils/channelData';

/**
 * Manage Channels page and its "Add Channel" form.
 *
 * Form structure (AngularJS), one row per field:
 *   form[name="channelsCtrl.newChannelForm"]
 *     .form-group > label.col-form-label "Group *"  +  .col-6 > control
 * The page also has a hidden update form with the same placeholders, so every
 * locator is scoped to the add form.
 */
export class ManageChannelsPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly channelConfigTab: Locator;
  readonly addChannelTab: Locator;
  readonly updateButton: Locator;

  readonly form: Locator;
  readonly channelTypeSelect: Locator;
  readonly appSelect: Locator; // facebook / instagram only
  readonly partySelect: Locator;
  readonly zoneSelect: Locator;
  readonly parliamentSelect: Locator;
  readonly constituenciesSelect: Locator;
  readonly channelNameInput: Locator;
  readonly emailInput: Locator;
  readonly phoneInput: Locator;
  readonly addChannelSubmitButton: Locator;
  readonly cancelButton: Locator;
  readonly requiredErrors: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Manage Channels', exact: true });
    this.channelConfigTab = page.getByText('Channel Config', { exact: true });
    this.addChannelTab = page.getByText('Add Channel', { exact: true }).first();
    this.updateButton = page.getByRole('button', { name: 'Update', exact: true });

    this.form = page.locator('form[name="channelsCtrl.newChannelForm"]');
    this.channelTypeSelect = this.form.locator('select[name="channelType"]');
    this.appSelect = this.row('App').locator('select');
    this.partySelect = this.form.locator('select[name="channelParty"]');
    this.zoneSelect = this.form.locator('select[name="channelZone"]');
    this.parliamentSelect = this.form.locator('select[name="channelCluster"]');
    this.constituenciesSelect = this.row('Constituencies').locator('select');

    this.channelNameInput = this.form.getByPlaceholder('Add Channel Name');
    this.emailInput = this.form.getByPlaceholder('Add Email');
    this.phoneInput = this.form.getByPlaceholder('Add Phone');

    this.addChannelSubmitButton = this.form.getByRole('button', { name: 'Add Channel', exact: true });
    this.cancelButton = this.form.getByRole('button', { name: 'Cancel', exact: true });
    this.requiredErrors = this.form.getByText('This field is required');
  }

  /** The visible form row whose label is exactly `label` (the required "*" is ignored). */
  row(label: string): Locator {
    return this.form
      .locator('.form-group')
      .filter({ has: this.page.locator('label.col-form-label', { hasText: exactText(label) }) })
      .locator('visible=true')
      .first();
  }

  /** Opens Manage Channels directly (needs the saved login session). */
  async goto() {
    await this.page.goto('/#/home/settings/manage-channels');
    if (this.page.url().includes('login')) {
      throw new Error('Not logged in: saved session expired. Re-run so tests/auth.setup.ts logs in again.');
    }
    await this.verifyLoaded();
  }

  async verifyLoaded() {
    await expect(this.heading).toBeVisible();
    await expect(this.channelConfigTab).toBeVisible();
  }

  async openAddChannelTab() {
    await this.addChannelTab.click();
    await expect(this.channelTypeSelect).toBeVisible();
  }

  // ---------- field helpers ----------

  /**
   * Native <select>, chosen by visible text. selectOption waits for the option to
   * exist, which covers cascading lists (Zone > Parliament > Constituencies, App > Page).
   */
  private async selectNative(select: Locator, value: string, field: string) {
    if (!value) return;
    await expect(select, `${field} dropdown`).toBeEnabled();
    await expect(select.locator('option', { hasText: exactText(value) }), `${field} option "${value}"`).toHaveCount(1, {
      timeout: 15_000,
    });
    await select.selectOption({ label: value });
    await expect(select.locator('option:checked'), `${field} selected`).toHaveText(value);
  }

  private async fillText(input: Locator, value: string) {
    if (!value) return;
    await input.fill(value);
    await expect(input).toHaveValue(value);
  }

  /**
   * Group / Sub Group / Keywords custom <multiselect>:
   * opens it, filters with "Search Keys", ticks each value, then closes it.
   */
  private async selectMulti(label: string, values: string[]) {
    if (!values.length) return;
    const field = this.row(label);
    const widget = field.locator('multiselect');
    await expect(widget, `${label} list did not load`).toBeVisible({ timeout: 45_000 });

    const toggle = widget.locator('button[ng-click="toggleSelect()"]');
    const dropdown = widget.locator('.dropdown');
    const search = widget.getByPlaceholder('Search Keys');

    if (!(await isOpen(dropdown))) await toggle.click();
    await expect(dropdown).toHaveClass(/\bopen\b/);

    for (const value of values) {
      await search.fill(value);
      const item = widget.locator('li[ng-repeat] a').filter({ hasText: exactText(value) });
      await expect(item, `${label} option "${value}" not found`).toHaveCount(1);
      if (!(await item.locator('i.fa-check-circle').count())) await item.click();
      await expect(item.locator('i.fa-check-circle'), `${label} "${value}" ticked`).toHaveCount(1);
    }
    await search.fill('');

    // Escape does not close this widget; the toggle button does.
    if (await isOpen(dropdown)) await toggle.click();
    await expect(dropdown).not.toHaveClass(/\bopen\b/);
    await expect(toggle).toContainText(`${values.length} Selected`);
  }

  /** Radio-button rows: Page Type, Status, and the Yes/No questions. */
  private async setRadio(label: string, option: string) {
    if (!option) return;
    // The real <input type=radio> is hidden behind a styled label, so click the label text.
    const optionLabel = this.row(label).locator('label').filter({ hasText: exactText(option) });
    const radio = optionLabel.locator('input[type="radio"]');
    if (!(await radio.isChecked())) await optionLabel.click();
    await expect(radio, `${label} = ${option}`).toBeChecked();
  }

  // ---------- public API ----------

  async selectChannelType(type: string) {
    await this.selectNative(this.channelTypeSelect, type, 'Channel Type');
  }

  async expectSelectedChannelType(type: string) {
    await expect(this.channelTypeSelect.locator('option:checked')).toHaveText(type);
  }

  /** Fills every field of the Add Channel form from one Excel row. Blank optional cells are skipped. */
  async fillChannelForm(d: ChannelData) {
    await this.selectChannelType(d.channelType);

    // facebook / instagram: Page Type + App, and URL / Page Name is a dropdown of pages.
    const urlRow = this.row('URL / Page Name');
    if (await this.row('Page Type').isVisible()) {
      await this.setRadio('Page Type', d.pageType);
    }
    if (await this.row('App').isVisible()) {
      await this.selectNative(this.appSelect, d.app, 'App');
    }
    if (await urlRow.locator('select').isVisible()) {
      await this.selectNative(urlRow.locator('select'), d.url, 'URL / Page Name');
    } else {
      await this.fillText(urlRow.locator('input'), d.url);
    }

    await this.fillText(this.channelNameInput, d.channelName);

    await this.selectNative(this.partySelect, d.party, 'Party');
    await this.selectNative(this.zoneSelect, d.zone, 'Zone');
    await this.selectNative(this.parliamentSelect, d.parliament, 'Parliament');
    await this.selectNative(this.constituenciesSelect, d.constituencies, 'Constituencies');

    await this.selectMulti('Group', d.groups);
    await this.selectMulti('Sub Group', d.subGroups); // list loads after Group is chosen
    await this.selectMulti('Keywords', d.keywords);

    await this.fillText(this.emailInput, d.email);
    await this.fillText(this.phoneInput, d.phone);

    await this.setRadio('Status', d.status);
    await this.setRadio('Consider Keywords For Streaming', d.considerKeywordsForStreaming);
    await this.setRadio('Enable Schedule', d.enableSchedule);
    await this.setRadio('Enable Engagement Update', d.enableEngagementUpdate);
  }

  /** "Add Channel" stays disabled while any required field is missing. */
  async expectReadyToSubmit() {
    await expect(this.requiredErrors).toHaveCount(0);
    await expect(this.addChannelSubmitButton).toBeEnabled();
  }

  /**
   * Clicks "Add Channel", approves the "Add Confirmation" popup ("Are you sure to add channel ?" > Add),
   * then verifies: the save API returned 201, the success toast appeared and the form was reset.
   * Returns the success message shown by the app.
   */
  async submitAndVerify(): Promise<string> {
    await this.expectReadyToSubmit();
    await this.addChannelSubmitButton.click();

    // Confirmation popup (uib modal)
    const confirmModal = this.page.locator('.modal-content').filter({ hasText: 'Add Confirmation' });
    await expect(confirmModal).toBeVisible();
    await expect(confirmModal.locator('.modal-body')).toContainText('Are you sure to add channel');

    const responsePromise = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/client\/[^/]+\/channels\/?(\?|$)/.test(r.url()),
    );
    await confirmModal.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(confirmModal).toBeHidden();

    // Save API
    const response = await responsePromise;
    const body = await response.json().catch(() => ({}));
    const apiMessage: string =
      body?.response?.error || body?.response?.status_message || body?.status_message || '';
    expect(response.status(), `Add channel failed (HTTP ${response.status()}): ${apiMessage || JSON.stringify(body)}`).toBe(201);

    // Success toast: the app shows the API's status_message, or "Channel Added Successfully"
    const expected = body?.status_message || 'Channel Added Successfully';
    const toast = this.page.locator('#toast-container, .toast').filter({ hasText: expected }).first();
    await expect(toast, `success message "${expected}"`).toBeVisible();

    // Facebook pages may ask to also link the Instagram account. Decline it (Close).
    const instaModal = this.page.locator('.modal-content').filter({ hasText: /instagram/i });
    if (await instaModal.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await instaModal.getByRole('button', { name: /close/i }).first().click();
    }

    // After a successful add the app resets the form.
    await expect(this.channelTypeSelect.locator('option:checked')).toHaveText('Select a channel type');
    return expected;
  }
}

function exactText(s: string): RegExp {
  // Matches the whole text, ignoring surrounding spaces / &nbsp; and a trailing "*".
  const escaped = s.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^[\\s\\u00a0]*${escaped}[\\s\\u00a0*]*$`);
}

async function isOpen(dropdown: Locator): Promise<boolean> {
  return /\bopen\b/.test((await dropdown.getAttribute('class')) ?? '');
}
