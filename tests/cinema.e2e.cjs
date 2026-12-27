const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const baseURL = process.env.ZUIMI_E2E_BASE_URL || "http://127.0.0.1:3303";
if (!["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) {
  throw Error("Run cinema tests against a local frontend only.");
}

async function open(t, width) {
  const browser = await chromium.launch({ executablePath: process.env.ZUIMI_BROWSER_PATH || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL, viewport: { width, height: 820 }, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  page.setDefaultTimeout(15000);
  return page;
}

async function fits(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

test("Public posters wrap, and the cinema entry still leads through sign-in", async (t) => {
  const page = await open(t, 350);
  await page.goto("/", { timeout: 90000 });
  const caption = page.locator(".caption");
  await page.getByRole("button", { name: "Previous poster" }).click();
  await caption.getByText("Night Bus").waitFor();
  await page.getByRole("button", { name: "Next poster" }).click();
  await caption.getByText("Soft Places").waitFor();
  await fits(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await fits(page);
  await page.getByRole("link", { name: "Explore films" }).click();
  await page.waitForURL("**/test/welcome", { timeout: 60000 });
});

test("The welcome screen preserves film deep links for both account paths", async (t) => {
  const page = await open(t, 320);
  const path = "/test/films/sample?buy=1";
  await page.goto(path);
  for (const [name, route] of [["Sign in", "sign-in"], ["Create account", "sign-up"]]) {
    const href = await page.getByRole("link", { name, exact: true }).getAttribute("href");
    assert.equal(href, "/test/" + route + "?next=" + encodeURIComponent(path));
  }
  await fits(page);
});
