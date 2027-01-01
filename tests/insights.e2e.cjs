const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const baseURL = process.env.ZUIMI_E2E_BASE_URL || "http://127.0.0.1:3303";
if (!["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) {
  throw Error("Run insights tests against a local frontend only.");
}
const FILM = "0b8f2a52-9a0e-4b5c-9d27-0f6f2f5b7a11";

/** One second of silence, so the trailer really plays. */
function silence() {
  const rate = 8000;
  const samples = rate * 2;
  const file = Buffer.alloc(44 + samples, 128);
  file.write("RIFF", 0); file.writeUInt32LE(36 + samples, 4); file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16); file.writeUInt16LE(1, 20); file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24); file.writeUInt32LE(rate, 28); file.writeUInt16LE(1, 32); file.writeUInt16LE(8, 34);
  file.write("data", 36); file.writeUInt32LE(samples, 40);
  return file;
}

async function open(t, { signedIn = true, width = 1280, asked = true } = {}) {
  const browser = await chromium.launch({
    executablePath: process.env.ZUIMI_BROWSER_PATH || undefined, args: ["--autoplay-policy=no-user-gesture-required"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL, viewport: { width, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(20000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  t.after(() => assert.deepEqual(problems, []));
  if (signedIn) await page.context().addCookies([{ name: "zuimi_viewer_access", value: "local-fixture", url: baseURL }]);

  const events = new Map();
  const batches = [];
  const choice = { tracking: asked, asked };
  await page.route("**/api/viewer/insights", (route) => {
    const batch = route.request().postDataJSON();
    batches.push(batch);
    for (const event of batch.events) events.set(event.key, event);
    // Like the server: a yes from the device counts until the account has an answer of its own.
    const tracking = choice.asked ? choice.tracking : batch.agreed;
    return route.fulfill({ json: { tracking, kept: tracking ? batch.events.length : 0 } });
  });
  const film = {
    id: FILM, title: "The Weaver", price: "50.00", duration: 90, genre_profiles_data: [], actors: [], cast: "", director: "", release_date: "2026-01-01",
    trailer_url: `${baseURL}/trailer.wav`, watchable_on_web: true,
  };
  await page.route("**/trailer.wav", (route) => route.fulfill({ contentType: "audio/wav", body: silence() }));
  await page.route("**/api/viewer/backend/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/viewer/backend/", "").replace(/\/$/, "");
    if (path === "insights/choice" && route.request().method() === "PUT") Object.assign(choice, route.request().postDataJSON(), { asked: true });
    const responses = {
      "insights/choice": choice, movies: [film], [`movies/${FILM}`]: film, "movies/my-purchases": [], "movies/recommendations": [],
      "movies/library": { saved_movie_ids: [], playlists: [] }, "user/profile": { full_name: "Test Viewer" },
      wallet: { balance: "10.00", user: "viewer" }, notifications: { unread_count: 0, results: [] },
      "community/notifications/unread-count": { count: 0 }, "community/comments": { results: [], next: null },
      "community/posts": { results: [], next: null }, "community/feed": { results: [], next: null },
      "paystack/start": { reference: "PS_1", authorization_url: `${baseURL}/paystack-stand-in` },
      "paystack/verify": { status: "FAILED", fulfilled: false, tokens: "0" },
    };
    return path in responses ? route.fulfill({ json: responses[path] }) : route.fulfill({ status: 404, json: {} });
  });
  await page.route("**/paystack-stand-in", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Paystack</h1>" }));
  const find = async (kind, check = () => true) => {
    for (let wait = 0; wait < 100; wait += 1) {
      const found = [...events.values()].find((event) => event.kind === kind && check(event));
      if (found) return found;
      await page.waitForTimeout(150);
    }
    assert.fail(`No ${kind} event. Got ${JSON.stringify([...events.values()])}`);
  };
  return { page, events, batches, choice, find };
}

test("Looking at a film, its trailer and its price without buying is recorded", async (t) => {
  const { page, find } = await open(t);
  await page.goto(`/test/films/${FILM}`, { timeout: 90000 });
  await page.getByRole("button", { name: "Watch trailer" }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: /^Buy/ }).click();
  await page.getByText("You need").waitFor();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("link", { name: "Community", exact: true }).first().click();

  const trailer = await find("trailer", (event) => event.seconds > 0.5);
  assert.equal(trailer.film, FILM);
  assert.ok(trailer.seconds < 2.5, `${trailer.seconds}`);
  assert.ok(trailer.reached > 0 && trailer.length === 2, JSON.stringify(trailer));
  assert.deepEqual((await find("film_purchase")).details, { result: "left", short_of_tokens: true });
  const view = await find("screen", (event) => event.screen === "film" && event.seconds >= 1.5);
  assert.equal(view.film, FILM);
});

test("Buying tokens shows the time before typing and the time on Paystack", async (t) => {
  const { page, find } = await open(t);
  await page.goto("/test/wallet/buy", { timeout: 90000 });
  await page.getByLabel("Zuimi tokens (Ƶ)").waitFor();
  await page.waitForTimeout(1000);
  await page.getByLabel("Zuimi tokens (Ƶ)").pressSequentially("10");
  await page.getByRole("button", { name: "Continue to Paystack" }).click();
  await page.getByRole("heading", { name: "Paystack" }).waitFor();
  // What the closing page sends goes past the stand-in, so look at what the next page sends.
  await page.waitForTimeout(1500);
  await page.goto("/test/wallet/return?reference=PS_1");
  const after = await find("token_purchase", (event) => event.details.checkout_seconds > 0);
  const { first_input, decided, checkout_seconds, ...rest } = after.details;
  assert.ok(first_input > 0.2 && decided >= first_input && checkout_seconds >= 1.4, JSON.stringify(after));
  assert.deepEqual(rest, { step: "checkout", references: ["PS_1"], changes: 2, amount: 157.8 });
});

test("Joining is recorded before there is an account, without what was typed", async (t) => {
  const { page, batches, find } = await open(t, { signedIn: false });
  await page.goto("/test/welcome", { timeout: 90000 });
  await page.getByRole("button", { name: "Yes, record" }).click();
  await page.waitForTimeout(500);
  await page.getByRole("link", { name: "Create account" }).click();
  await page.getByRole("heading", { name: "Create your account" }).waitFor();
  await page.getByLabel("Full name").fill("Secret Name");
  await page.waitForTimeout(500);
  await page.getByRole("link", { name: "Sign in" }).click();
  await find("screen", (event) => event.screen === "welcome");
  await find("screen", (event) => event.screen === "sign_up");
  assert.ok(!JSON.stringify(batches).includes("Secret"));
  assert.equal(new Set(batches.map((batch) => batch.visitor)).size, 1);
});

test("Nothing is recorded or kept until the person answers, and no means no", async (t) => {
  for (const [width, signedIn, path] of [[390, false, "/test/welcome"], [1280, true, "/test/discover"]]) {
    const { page, batches, choice } = await open(t, { signedIn, width, asked: false });
    const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("zuimi:viewer-insights")));
    await page.goto(path, { timeout: 90000 });
    const question = page.getByRole("region", { name: "Can we record how you use Zuimi?" });
    await question.waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.ZUIMI_SHOTS) await page.screenshot({ path: `${process.env.ZUIMI_SHOTS}/ask-${width}.png` });
    const [no, yes] = await Promise.all(["No, don’t record", "Yes, record"].map((name) => question.getByRole("button", { name }).evaluate(
      (button) => [getComputedStyle(button).backgroundColor, button.offsetWidth, button.offsetHeight],
    )));
    assert.deepEqual(no, yes);
    await page.waitForTimeout(6000);
    assert.deepEqual(await kept(), { choice: null });
    await question.getByRole("button", { name: "No, don’t record" }).click();
    await question.waitFor({ state: "detached" });
    await page.reload();
    await page.waitForTimeout(1000);
    // Leaving a screen is what sends it.
    await page.getByRole("link", { name: signedIn ? "Community" : "Create account", exact: true }).first().click();
    await page.waitForTimeout(6000);
    assert.equal(await question.count(), 0);
    assert.deepEqual(await kept(), { choice: "no" });
    assert.equal(batches.length, 0);
    assert.deepEqual(choice, signedIn ? { tracking: false, asked: true } : { tracking: false, asked: false });
  }
});

test("An answer given before signing in follows the person into their account", async (t) => {
  const { page, choice, find } = await open(t, { signedIn: false, asked: false });
  await page.goto("/test/sign-up", { timeout: 90000 });
  await page.getByRole("button", { name: "Yes, record" }).click();
  await page.context().addCookies([{ name: "zuimi_viewer_access", value: "local-fixture", url: baseURL }]);
  await page.goto("/test/discover");
  await page.waitForTimeout(1000);
  await page.getByRole("link", { name: "Community", exact: true }).first().click();
  await find("screen", (event) => event.screen === "discover");
  assert.deepEqual(choice, { tracking: true, asked: true });
  assert.equal(await page.getByText("Can we record how you use Zuimi?").count(), 0);
});

test("Anyone can read the Privacy Policy, and the question stays out of its way", async (t) => {
  const { page } = await open(t, { signedIn: false, width: 390, asked: false });
  await page.goto("/test/privacy-policy", { timeout: 90000 });
  await page.getByRole("heading", { name: "Zuimi Privacy Policy" }).waitFor();
  assert.ok(await page.locator("table").count() >= 4);
  assert.equal(await page.getByRole("region", { name: "Can we record how you use Zuimi?" }).count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.ZUIMI_SHOTS) await page.screenshot({ path: `${process.env.ZUIMI_SHOTS}/policy.png` });
});

test("The switch in settings stops recording", async (t) => {
  const { page, batches, choice } = await open(t, { width: 390 });
  await page.goto("/test/settings/privacy", { timeout: 90000 });
  const control = page.getByRole("switch", { name: "Record how I use Zuimi" });
  assert.ok(await control.isChecked());
  await control.click();
  await page.waitForFunction(() => !document.querySelector("[role=switch]").checked);
  assert.equal(choice.tracking, false);
  const before = batches.length;
  await page.goto("/test/discover");
  await page.waitForTimeout(6000);
  await page.goto("/test/community");
  await page.waitForTimeout(500);
  assert.equal(batches.length, before);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

const usage = (people, visits, seconds) => ({ people, visits, seconds, seconds_per_visit: seconds / visits });
const plays = (numbers, extra) => ({
  plays: 50, people: 31, not_measured: 4, typical_seconds: 48,
  stopped_in: Object.fromEntries(["first_quarter", "second_quarter", "third_quarter", "last_quarter", "finished"].map((key, i) => [key, numbers[i]])),
  ...extra,
});
const REPORT = {
  days: 30, platform: "", total: usage(128, 410, 402300), web: usage(51, 120, 88200), mobile: usage(94, 290, 314100),
  sections: [["Watching", 251000], ["Community", 61200], ["Film pages", 40100], ["Home", 30400], ["Discover", 12600], ["Buy tokens", 7000]]
    .map(([label, seconds], i) => ({ screen: label, label, seconds, people: 90 - i * 9, opened: 400 - i * 50 })),
  films: [["The Weaver", 42, 11], ["A Very Long Film Title About Lagos at Night", 30, 2]].map(([title, viewers, now_own], i) => ({
    film: String(i), title, viewers, now_own, not_bought: viewers - now_own, views: viewers * 2, seconds_per_view: 47.2,
    trailer_plays: 20 - i * 20, trailer_reached_percent: i ? null : 61,
  })),
  trailers: plays([18, 9, 5, 3, 11]), film_plays: plays([6, 3, 2, 5, 30], { typical_seconds: 4210 }),
  token_purchases: {
    opened: 60, entered_amount: 44, went_to_paystack: 29, paid: 21, with_errors: 3, asked_someone: 5,
    typical_seconds: { on_screen: 41, before_typing: 9, before_paystack: 33, on_paystack: 74 },
    left: [["opened", 16, 8], ["amount", 11, 35], ["method", 4, 52], ["checkout", 8, 60]].map(([after, times, typical_seconds]) => ({ after, times, typical_seconds })),
  },
  film_purchases: { opened: 80, bought: 35, left: 43, failed: 2, short_of_tokens: 30, typical_seconds: 12 },
  joining: [["Welcome", 200], ["Sign up", 90], ["Enter the code", 61], ["Set up profile", 55]].map(([label, visitors]) => ({ screen: label, label, visitors, seconds_per_view: 31 })),
};

test("Admins given access see the report and can filter it", async (t) => {
  for (const width of [390, 1440]) {
    const { page } = await open(t, { signedIn: false, width });
    await page.route("**/api/admin/session", (route) => route.fulfill({ json: { user: {
      id: "reader", email: "reader@example.test", is_dashboard_admin: true, is_staff: true, is_superuser: false, permissions: { insights: "view" },
    } } }));
    const asked = [];
    await page.route("**/api/admin/backend/**", (route) => {
      const url = new URL(route.request().url());
      if (!url.pathname.includes("insights/report")) return route.fulfill({ status: 403, json: {} });
      asked.push(Object.fromEntries(url.searchParams));
      return route.fulfill({ json: REPORT });
    });
    await page.goto("/admin/insights", { timeout: 90000 });
    await page.getByRole("heading", { name: "Films viewed but not bought" }).waitFor();
    await page.getByText("31 of 42").waitFor();
    await page.getByText("Left before typing an amount").waitFor();
    await page.getByLabel("Platform").selectOption("mobile");
    await page.waitForFunction(() => !document.querySelector("[aria-busy=true]"));
    assert.deepEqual(asked.at(-1), { days: "30", platform: "mobile" });
    assert.ok(await page.locator("main").evaluate((main) => main.scrollWidth <= main.clientWidth));
    if (process.env.ZUIMI_SHOTS) {
      const height = await page.locator("main").evaluate((main) => main.scrollHeight + 80);
      await page.setViewportSize({ width, height });
      await page.screenshot({ path: `${process.env.ZUIMI_SHOTS}/admin-${width}.png` });
    }
  }
});
