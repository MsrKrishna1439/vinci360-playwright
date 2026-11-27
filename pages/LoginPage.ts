import { Page, Locator, expect } from '@playwright/test';

export class LoginPage {
  readonly page: Page;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.usernameInput = page.getByRole('textbox', { name: 'Email' });
    this.passwordInput = page.getByRole('textbox', { name: 'Password' });
    this.loginButton = page.getByRole('button', { name: 'Sign In', exact: true });
  }

  async goto() {
    await this.page.goto('/');
    // Wait for the Angular app to finish loading its scripts and config. Submitting earlier
    // sometimes makes the API answer 401 "not a valid user for this domain".
    await this.page.waitForLoadState('networkidle');
    await expect(this.loginButton).toBeVisible();
  }

  /** Logs in and checks the login API response. Retries once after a reload if the API rejects it. */
  async login(username: string, password: string, attempts = 3) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      await this.usernameInput.fill(username);
      await this.passwordInput.fill(password);

      const responsePromise = this.page.waitForResponse(
        (r) => /\/user\/login\/?$/.test(new URL(r.url()).pathname) && r.request().method() === 'POST',
      );
      await this.loginButton.click();
      const response = await responsePromise;
      if (response.ok()) return;

      const body = await response.text().catch(() => '');
      if (attempt === attempts) {
        throw new Error(`Login failed (HTTP ${response.status()}): ${body}`);
      }
      console.warn(`Login attempt ${attempt} returned ${response.status()} ${body}; reloading and retrying`);
      await this.goto();
    }
  }
}
