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
      page.setDefaultNavigationTimeout(25000);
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

const superuser = {
  id: 'responsive-admin',
  email: 'admin@example.test',
  is_staff: true,
  is_superuser: true,
  is_dashboard_admin: true,
  permissions: {},
  capabilities: { manage_operators: true },
};

async function dashboardPage(t, browser, width, admin = superuser) {
  const context = await browser.newContext({ baseURL, viewport: { width, height: 720 }, hasTouch: width < 1024 });
  t.after(() => context.close());
  await context.route('**/api/admin/session', route => route.fulfill({ json: { user: admin } }));
  // Supply every overview feed so a missing local session cannot redirect navigation tests to login.
  const feeds = {
    'movies': [],
    'movies/admin/media/assets': [],
    'coordination/applications': [],
    'community/report-review': { count: 0, results: [], next: null },
    'newsletter/waitlist': [],
    'dashboard-admins/audit': { events: [] },
  };
  await context.route('**/api/admin/backend/**', route => {
    const key = new URL(route.request().url()).pathname.split('/backend/')[1].replace(/\/$/, '');
    if (route.request().method() !== 'GET' || !Object.hasOwn(feeds, key)) return route.abort();
    return route.fulfill({ json: feeds[key] });
  });
  await context.route('**/api/admin/backend/newsletter/admin/summary/**', route => route.fulfill({
    json: { subscriber_count: 12, draft_count: 3, queued_count: 0, sent_count: 6 },
  }));
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(25000);
  page.setDefaultTimeout(12000);
  return page;
}

test('dashboard navigation works at phone, tablet and desktop widths', { timeout: 120000 }, async t => {
  const browser = await openBrowser(t);
  for (const width of [320, 768, 1024, 1440]) {
    await t.test(`viewport ${width}px`, async t => {
      const page = await dashboardPage(t, browser, width);
      await page.goto('/admin');
      await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
      await noPageOverflow(page);

      const nav = page.getByRole('navigation', { name: 'Admin navigation' });
      const open = page.getByRole('button', { name: 'Open admin navigation' });
      const close = page.getByRole('button', { name: 'Close admin navigation' });
      if (width < 1024) {
        assert.equal(await nav.isVisible(), false);
        await open.click();
        assert.equal(await close.getAttribute('aria-expanded'), 'true');
        assert.equal(await nav.getByRole('link', { name: 'Dashboard', exact: true }).getAttribute('aria-current'), 'page');
        await page.keyboard.press('Escape');
        await nav.waitFor({ state: 'hidden' });
        assert.equal(await open.evaluate(button => document.activeElement === button), true);
        await open.click();
      } else {
        await nav.waitFor();
        assert.equal(await open.isVisible(), false);
      }
      await nav.getByRole('link', { name: 'Tutorials & Help' }).click();
      await page.waitForURL('**/admin/tutorials');
      await page.locator('#admin-content h1').waitFor();
      assert.equal(await nav.isVisible(), width >= 1024);
      await noPageOverflow(page);
    });
  }
});

test('mobile navigation respects roles and keeps tutorial targets visible', { timeout: 120000 }, async t => {
  const browser = await openBrowser(t);
  const page = await dashboardPage(t, browser, 390, {
    ...superuser, is_superuser: false, capabilities: {}, permissions: { overview: 'view' },
  });
  await page.goto('/admin');
  const open = page.getByRole('button', { name: 'Open admin navigation' });
  const nav = page.getByRole('navigation', { name: 'Admin navigation' });
  await open.click();
  assert.deepEqual(await nav.getByRole('link').allTextContents(), ['Dashboard', 'Tutorials & Help']);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Page Help' }).click();
  const help = page.getByRole('button', { name: /Understand the admin dashboard/ });
  await help.waitFor();
  const bounds = await help.boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 390);

  await page.goto('/admin?tutorial=admin-dashboard-overview&step=3');
  await nav.waitFor();
  assert.equal(await page.getByRole('button', { name: 'Close admin navigation' }).isDisabled(), true);
});

test('admin data tables scroll within their own region on a phone', { timeout: 90000 }, async t => {
  const browser = await openBrowser(t);
  const page = await dashboardPage(t, browser, 320);
  await page.route(/\/api\/admin\/backend\/dashboard-admins\/audit\/?(?:\?|$)/, route => route.fulfill({
    json: {
      events: [{
        id: 1, actor: 'admin-with-a-long-email-address@example.test', action: 'admin.change',
        target: 'fixture-id-that-is-long-enough-to-test-wrapping', details: { status: 'updated' },
        created_at: '2026-12-01T11:00:00Z',
      }],
      next_before: null,
    },
  }));
  await page.route('**/api/admin/backend/newsletter/broadcasts/**', route => route.fulfill({ json: [] }));
  await page.route('**/api/admin/backend/newsletter/waitlist/**', route => route.fulfill({ json: [{
    id: 'subscriber-1', email: 'subscriber-with-a-long-email-address@example.test', first_name: 'Test',
    last_name: 'Subscriber', created_at: '2026-12-01T11:00:00Z',
  }] }));

  for (const [route, label] of [
    ['/admin/audit', 'Audit history table'],
    ['/admin/newsletter', 'Newsletter history table'],
    ['/admin/subscribers', 'Subscribers table'],
  ]) {
    await page.goto(route);
    const table = page.getByRole('region', { name: label });
    await table.waitFor();
    await noPageOverflow(page);
    await table.focus();
    assert.equal(await table.evaluate(node => document.activeElement === node), true);
    const scrolled = await table.evaluate(node => {
      node.scrollTo({ left: node.scrollWidth, behavior: 'instant' });
      return { left: node.scrollLeft, width: node.clientWidth, scroll: node.scrollWidth };
    });
    assert.ok(scrolled.left > 0, `${label} can scroll: ${JSON.stringify(scrolled)}`);
  }
});

test('movie upload, newsletter formatting and report review stay usable on a phone', { timeout: 120000 }, async t => {
  const browser = await openBrowser(t);
  const page = await dashboardPage(t, browser, 320);
  await page.route(/\/api\/admin\/backend\/(?:movies|producers)\//, route => route.fulfill({ json: [] }));
  await page.route(/\/api\/admin\/backend\/community\/report-review\/?\?(?:.*)/, route => route.fulfill({
    json: {
      count: 1, next: null, results: [{
        id: 'report-1', reason: 'Fixture report', details: '', created_at: '2026-12-01T11:00:00Z',
        target: { type: 'post', title: 'Fixture film', body: 'Example text', removed: false, deleted: false, spoiler: false },
        author: { name: 'Example viewer', restricted: false, suspended: false },
      }],
    },
  }));

  await page.goto('/admin/movies');
  const details = page.getByRole('heading', { name: 'Movie details', exact: true });
  await details.waitFor();
  await noPageOverflow(page);
  await page.getByRole('button', { name: /upload video for a saved movie/i }).click();
  await details.waitFor({ state: 'hidden' });
  await noPageOverflow(page);
  await page.getByRole('button', { name: /add a new movie/i }).click();
  await details.waitFor();

  await page.goto('/admin/compose-letter');
  const toolbar = page.getByRole('group', { name: 'Newsletter formatting' });
  await toolbar.waitFor();
  for (const label of ['Bold', 'Italic', 'Strikethrough', 'Link', 'Bullet list', 'Insert image']) {
    const bounds = await toolbar.getByRole('button', { name: label, exact: true }).boundingBox();
    assert.ok(bounds && bounds.width >= 44 && bounds.x >= 0 && bounds.x + bounds.width <= 320, label);
  }
  await noPageOverflow(page);

  await page.setViewportSize({ width: 320, height: 360 });
  await page.goto('/admin/reports');
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Review report' });
  await dialog.waitFor();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await noPageOverflow(page);
});

test('newsletter image actions are visible without hover on a touch screen', { timeout: 90000 }, async t => {
  const browser = await openBrowser(t);
  const page = await dashboardPage(t, browser, 390);
  await page.route('**/api/admin/backend/newsletter/media/**', route => route.fulfill({
    json: [{
      id: 'image-fixture', media_type: 'IMAGE', uploaded_at: '2026-12-01T11:00:00Z',
      media_data: { url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg' },
    }],
  }));
  await page.route('**/_next/image?**', route => route.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20"/></svg>',
  }));
  await page.goto('/admin/images');
  const copy = page.getByRole('button', { name: 'Copy Link', exact: true });
  await copy.waitFor();
  assert.equal(await copy.evaluate(node => getComputedStyle(node.parentElement).opacity), '1');
  await noPageOverflow(page);
});

test('grouped navigation routes catalogue readers to the first permitted tab', async t => {
  const browser = await openBrowser(t);
  const page = await dashboardPage(t, browser, 1280, {
    ...superuser, is_superuser: false, capabilities: {}, permissions: { catalog: 'view' },
  });
  await page.route('**/api/admin/backend/**', route => route.fulfill({ json: [] }));
  await page.goto('/admin');
  const group = page.getByRole('link', {name: 'People & genres'});
  assert.equal(await group.getAttribute('href'), '/admin/directors');
  await group.click();
  const tabs = page.getByRole('navigation', {name: 'Section pages'});
  await tabs.waitFor();
  assert.deepEqual(await tabs.getByRole('link').allTextContents(), ['Directors', 'Actors', 'Genres']);
  await page.getByRole('button', {name:'Toggle sidebar'}).click();
  assert.equal(await group.isVisible(), false);
  await noPageOverflow(page);
});

test('a deep link opens the requested report page without making a decision', async t => {
  const browser = await openBrowser(t);
  const page = await dashboardPage(t, browser, 390);
  const requests = [];
  await page.route('**/api/admin/backend/community/**', route => {
    requests.push(route.request().method() + ' ' + new URL(route.request().url()).search);
    return route.fulfill({ json: {
      count: 21, next: null, results: [{
        id:'last-report', reason:'Missing credit', details:'', created_at:'2026-12-01T10:00:00Z',
        target:{ type:'post', title:'Test film', body:'Test body' }, author:{ name:'Test viewer' },
      }]
    }});
  });
  await page.goto('/admin/reports?page=2#report-last-report');
  await page.locator('#report-last-report').waitFor();
  assert.deepEqual([...new Set(requests)], ['GET ?status=pending&target=all&page=2']);
  assert.equal(await page.getByRole('dialog').count(), 0);
  await noPageOverflow(page);
});

test('team drawer rejects personal email addresses and closes without sending an invite', async t=>{
  const browser=await openBrowser(t);
  const page=await dashboardPage(t,browser,320);
  const writes=[];
  await page.route('**/api/admin/backend/dashboard-admins',route=>{
    if(route.request().method()!=='GET')writes.push(route.request().method());
    return route.fulfill({json:{accounts:[],roles:[{id:'custom',label:'Custom',defaults:{}}],sections:[{id:'catalog',label:'Films',levels:['none','view','manage']}]}});
  });
  await page.goto('/admin/admins');
  await page.getByRole('button',{name:'Invite admin'}).click();
  const drawer=page.getByRole('dialog',{name:'Invite a dashboard admin'});
  await drawer.getByLabel('Work email').fill('demo@example.test');
  await drawer.getByRole('button',{name:'Send invitation'}).click();
  await drawer.getByRole('alert').waitFor();
  assert.ok(await drawer.evaluate(d=>d.scrollWidth<=d.clientWidth));
  await page.keyboard.press('Escape');
  await drawer.waitFor({state:'hidden'});
  assert.deepEqual(writes,[]);
});

test('operator access changes require confirmation and forensics waits for an explicit launch', async t => {
  const browser = await openBrowser(t);
  const page = await dashboardPage(t, browser, 320);
  const writes = [];
  await page.route('**/api/admin/backend/operators**', route => {
    if (route.request().method() !== 'GET') writes.push(route.request().method());
    return route.fulfill({ json: [
      { id: 'user1', email: 'ctoadmin@example.test', enabled: true, active: true, role: 'cto' },
    ] });
  });
  await page.goto('/admin/operators');
  await page.getByRole('button', { name: 'Disable', exact: true }).click();
  const confirm = page.getByRole('dialog');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await confirm.waitFor({ state: 'hidden' });
  await noPageOverflow(page);
  await page.goto('/admin/forensics');
  await page.getByRole('button', { name: 'Open forensics console' }).waitFor();
  assert.equal(await page.getByRole('main').count(), 1);
  await noPageOverflow(page);
  assert.deepEqual(writes, []);
});
