const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const baseURL = process.env.ZUIMI_E2E_BASE_URL || "http://127.0.0.1:3303";
if (!["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) {
  throw Error("Run help tests against a local frontend only.");
}

const AT = "2026-12-31T10:22:00Z";
const PICTURE = { name: "bank-receipt.png", mimeType: "image/png", buffer: Buffer.from("picture") };

/** A signed-in viewer with one support message, and a stand-in for the core API. */
async function viewer(t, { width = 390, paymentsStatus = 200, pictures = true } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.ZUIMI_BROWSER_PATH || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL, viewport: { width, height: 844 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.context().addCookies([{ name: "zuimi_viewer_access", value: "local-fixture", url: baseURL }]);

  const item = (id, body, topic = "account") => ({
    id, topic, subject: body, status: "open", payment: null, film: null, created_at: AT, last_message_at: AT,
    messages: [{ id: 1, from_support: false, body, attachment_name: "", attachment_url: null, created_at: AT }],
  });
  const cases = { 7: item(7, "I cannot sign in") };
  const sent = [];
  await page.route("**/api/viewer/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/viewer/backend/", "").replace(/\/$/, "");
    const json = (body, status = 200) => route.fulfill({ json: body, status });
    if (request.method() === "POST" && path.startsWith("support/my-cases")) {
      const isJson = (request.headers()["content-type"] || "").includes("json");
      sent.push({ path, body: isJson ? request.postDataJSON() : null });
      if (!isJson && !pictures) return json({ detail: "Storage is off" }, 503);
      const body = isJson ? request.postDataJSON() : { message: "With a picture" };
      if (path === "support/my-cases") return json((cases[8] = item(8, body.message, body.topic)), 201);
      const found = cases[path.split("/")[2]];
      found.messages.push({ ...found.messages[0], id: found.messages.length + 1, body: body.message });
      found.status = "open";
      return json(found);
    }
    const id = path.match(/^support\/my-cases\/(\d+)$/)?.[1];
    if (id) return cases[id] ? json(cases[id]) : json({ detail: "No SupportCase matches the given query." }, 404);
    const responses = {
      "support/my-cases": { results: Object.values(cases), next: null },
      "movies/library": { saved_movie_ids: [], playlists: [] },
      movies: [{ id: "film-1", title: "The Weaver", genre_profiles_data: [], actors: [] }],
      "user/profile": { full_name: "Test Viewer" },
      wallet: { balance: "0", user: "viewer" },
      notifications: { unread_count: 1, results: [{
        id: "n1", type: "support_reply", title: "Zuimi support wrote to you", message: "We added the tokens.",
        details: { case: 7 }, is_read: false, created_at: AT,
      }] },
      "community/notifications/unread-count": { count: 0 },
    };
    if (path === "support/my-cases/payments") {
      return json([{ reference: "PS_1", amount: 500000, credited: false, created_at: AT }], paymentsStatus);
    }
    return path in responses ? json(responses[path]) : route.fulfill({ status: 404 });
  });
  return { page, sent, cases };
}

const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
const send = (page) => page.getByRole("button", { name: "Send to support" }).click();

test("A viewer finds Get help in settings and reports a missing payment", async (t) => {
  const { page, sent } = await viewer(t);
  await page.goto("/test/settings", { timeout: 90000 });
  await page.getByRole("link", { name: "Get help" }).click();
  await page.getByText("I cannot sign in").waitFor();
  await page.getByText("Waiting for support").waitFor();
  await fits(page);
  await page.getByRole("link", { name: "Write to support" }).click();
  await send(page);
  await page.getByText("Choose what it is about.").waitFor();
  await page.getByLabel("A payment didn’t arrive").check();
  await page.locator("select").selectOption("PS_1");
  assert.match(await page.locator("option[value=PS_1]").innerText(), /5,000.*no tokens added/);
  await send(page);
  await page.getByText("Tell us what happened.").waitFor();
  await page.getByLabel("What happened?").fill("No tokens came.");
  await fits(page);
  await send(page);
  await page.waitForURL("**/test/help/8");
  await page.getByText(/Case 8 · We have your message/).waitFor();
  assert.deepEqual(sent, [
    { path: "support/my-cases", body: { topic: "payment", message: "No tokens came.", payment: "PS_1" } },
  ]);
});

test("Changing the subject leaves the payment out, and a film can be chosen", async (t) => {
  const { page, sent } = await viewer(t, { width: 1280 });
  await page.goto("/test/help/new?payment=PS_1", { timeout: 90000 });
  await page.locator("option[value=PS_1]").waitFor({ state: "attached" });
  assert.equal(await page.locator("select").inputValue(), "PS_1");
  await page.getByLabel("A film I bought").check();
  await page.locator("select").selectOption("film-1");
  await page.getByLabel("What happened?").fill("It stops.");
  await send(page);
  await page.waitForURL("**/test/help/8");
  assert.deepEqual(sent[0].body, { topic: "film", message: "It stops.", film: "film-1" });
});

test("People can still write when their payments cannot be listed", async (t) => {
  const { page, sent } = await viewer(t, { paymentsStatus: 404 });
  await page.goto("/test/help/new?payment=PS_9", { timeout: 90000 });
  await page.getByLabel("What happened?").fill("Not confirmed.");
  await send(page);
  await page.waitForURL("**/test/help/8");
  assert.equal(sent[0].body.payment, "PS_9");
});

test("A picture is checked first, and a storage failure keeps the message", async (t) => {
  const { page, sent } = await viewer(t, { pictures: false });
  await page.goto("/test/help/7", { timeout: 90000 });
  const reply = page.getByLabel("Your reply");
  const file = page.locator("input[type=file]");
  await reply.fill("Here is the receipt.");
  await file.setInputFiles({ ...PICTURE, name: "receipt.pdf", mimeType: "application/pdf" });
  await page.getByText("Choose a JPG, PNG or WebP picture.").waitFor();
  await file.setInputFiles({ ...PICTURE, buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await page.getByText("Choose a picture smaller than 5 MB.").waitFor();
  assert.equal(sent.length, 0);
  await file.setInputFiles(PICTURE);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.getByText(/The picture could not be saved/).waitFor();
  assert.equal(await reply.inputValue(), "Here is the receipt.");
  await page.getByRole("button", { name: "Remove picture" }).click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.getByRole("list", { name: "Messages" }).getByText("Here is the receipt.").waitFor();
  assert.equal(await reply.inputValue(), "");
});

test("A support notification opens its conversation, and closed cases can be reopened", async (t) => {
  const { page, cases } = await viewer(t);
  cases[7].status = "closed";
  cases[7].messages.push({
    id: 2, from_support: true, body: "We added the tokens.", attachment_name: "proof.png",
    attachment_url: "https://files.example.test/proof.png", created_at: AT,
  });
  await page.goto("/test/notifications", { timeout: 90000 });
  await page.getByText("Zuimi support wrote to you").click();
  await page.waitForURL("**/test/help/7");
  await page.getByText(/This case is closed/).waitFor();
  assert.equal(await page.getByRole("link", { name: "proof.png" }).getAttribute("target"), "_blank");
  await page.getByLabel("Your reply").fill("It happened again.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.getByText(/We have your message/).waitFor();
  await page.goto("/test/help/404");
  await page.getByText("We couldn’t find that message.").waitFor();
});
