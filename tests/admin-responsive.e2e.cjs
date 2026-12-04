const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const baseURL = process.env.ZUIMI_E2E_BASE_URL || 'http://127.0.0.1:3303';
if (!['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname)) {
  throw new Error('Run this suite only against a local frontend.');
}

async function openBrowser(t) {
  const browser = await chromium.launch({
    executablePath: process.env.ZUIMI_BROWSER_PATH || undefined,
    headless: true,
  });
  t.after(() => browser.close());
  return browser;
}

async function noPageOverflow(page) {
  const sizes = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    mainWidth: document.querySelector('main')?.clientWidth,
    mainScroll: document.querySelector('main')?.scrollWidth,
  }));
  assert.ok(sizes.document <= sizes.viewport + 1, JSON.stringify(sizes));
  assert.ok(sizes.mainScroll <= sizes.mainWidth + 1, JSON.stringify(sizes));
}

test('admin login and email verification fit a narrow phone and desktop', { timeout: 120000 }, async t => {
  const browser = await openBrowser(t);
  for (const width of [320, 390, 1440]) {
    await t.test(`viewport ${width}px`, async t => {
      const context = await browser.newContext({ baseURL, viewport: { width, height: 700 }, hasTouch: width < 700 });
      t.after(() => context.close());
      const page = await context.newPage();
      const loginRequests = [];
      await context.route('**/api/admin/session', route => route.fulfill({ status: 401, json: {} }));
      await context.route('**/api/admin/session/login', route => {
        loginRequests.push(route.request().postDataJSON());
        return route.fulfill({ json: { requires_2fa: true, challenge_token: 'test-challenge' } });
      });
      await page.goto('/admin-login');
      await page.getByRole('heading', { name: 'Admin Login' }).waitFor();
      await noPageOverflow(page);

      await page.getByLabel('Admin Email').fill('admin@example.test');
      const password = page.getByLabel('Password', { exact: true });
      await password.fill('synthetic-password');
      await page.getByRole('button', { name: 'Show password' }).click();
      assert.equal(await password.getAttribute('type'), 'text');
      await page.getByRole('button', { name: 'Hide password' }).click();
      assert.equal(await password.getAttribute('type'), 'password');

      await page.getByRole('button', { name: 'Login to Admin Portal' }).click();
      const code = page.getByLabel('Email verification code');
      await code.waitFor();
      await noPageOverflow(page);
      const verify = page.getByRole('button', { name: 'Verify code' });
      assert.equal(await verify.isDisabled(), true);
      await code.fill('123456');
      const submitted = page.waitForResponse('**/api/admin/session/login');
      await verify.click();
      await submitted;
      assert.deepEqual(loginRequests, [
        { email: 'admin@example.test', password: 'synthetic-password' },
        { challenge_token: 'test-challenge', otp: '123456' },
      ]);
      await page.getByRole('button', { name: 'Back to login' }).click();
      await password.waitFor();
      await noPageOverflow(page);
    });
  }
});
