const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const baseURL = process.env.ZUIMI_E2E_BASE_URL || "http://127.0.0.1:3303";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname));
const date = "2026-12-24T12:00:00Z";
const person = {
  id: "u1",
  name: "Test Viewer",
  email: "viewer@example.test",
  user_name: "viewer",
  is_active: true,
  online: true,
};
const ticket = {
  id: 7,
  person,
  subject: "Missing film",
  status: "open",
  topic: "film",
  assigned_to: null,
  last_message_at: date,
  messages: [{ id: 1, body: "I paid yesterday", author_name: person.name, created_at: date }],
};
const list = (...results) => ({ count: results.length, results, next: null, previous: null });
async function desk(t, permissions, api, width = 1360) {
  const browser = await chromium.launch({ executablePath: process.env.ZUIMI_BROWSER_PATH || undefined });
  const page = await browser.newPage({ baseURL, viewport: { width, height: 810 } });
  page.setDefaultTimeout(18000);
  const errors = [],
    writes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/admin/session", (r) =>
    r.fulfill({
      json: { user: { id: "admin", email: "agent@example.test", is_dashboard_admin: true, permissions } },
    }),
  );
  await page.route("**/api/admin/backend/**", async (r) => {
    const request = r.request(),
      url = new URL(request.url()),
      key = url.pathname.split("/backend/")[1].replace(/\/$/, "");
    if (request.method() !== "GET")
      writes.push([request.method(), key, request.postData() ? request.postDataJSON() : null]);
    const json = api(key, url.searchParams, request);
    if (json === undefined) {
      errors.push(key);
      return r.abort();
    }
    if (json === null) return r.fulfill({ status: 204 });
    return r.fulfill({ json, status: json.errorStatus || 200 });
  });
  t.after(async () => {
    await browser.close();
    assert.deepEqual(errors, []);
  });
  return { page, writes };
}
async function fits(page) {
  assert.ok(await page.getByRole("main").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
}
test("support case permissions, reply validation and mobile thread", async (t) => {
  const { page, writes } = await desk(
    t,
    { support: "manage" },
    (key) =>
      ({
        "support/cases": { ...list(ticket), open_count: 1 },
        "support/cases/7": ticket,
        "support/cases/7/reply": { ...ticket, status: "waiting" },
      })[key],
    320,
  );
  await page.goto("/admin/support");
  await page.getByRole("link", { name: /Missing film/ }).click();
  await page.getByText("I paid yesterday").waitFor();
  await fits(page);
  const reply = page.getByLabel("Reply to viewer");
  await reply.fill("   ");
  const send = page.getByRole("button", { name: "Send reply" });
  assert.ok(await send.isDisabled());
  await reply.fill("Your film is now available.");
  await send.click();
  await page.waitForFunction(() => document.querySelector("textarea")?.value === "");
  assert.deepEqual(writes, [["POST", "support/cases/7/reply", { message: "Your film is now available." }]]);
});
test("read-only case reviewers cannot write or view blocked addresses", async (t) => {
  const { page, writes } = await desk(
    t,
    { support: "view" },
    (key) => ({ "support/cases": list(ticket), "support/cases/7": ticket })[key],
  );
  await page.goto("/admin/support?id=7");
  await page.getByText("I paid yesterday").waitFor();
  assert.equal(await page.getByLabel("Reply to viewer").count(), 0);
  assert.equal(await page.getByText("Take case").count(), 0);
  assert.equal(await page.getByText("Blocked emails").count(), 0);
  await page.goto("/admin/reports");
  await page.getByText("Access restricted").waitFor();
  assert.deepEqual(writes, []);
});
const profile = {
  ...person,
  joined_at: date,
  limits: [],
  transactions: [],
  reports: [],
  cases: [],
  payments: [],
  films: [],
  history: [],
  balance: "12",
  tokens_left_to_give: "5",
  signup_method: "email",
};
const reason = "Verified against the receipt";
test("user corrections respect allowance and surface backend reasons without exposing account controls", async (t) => {
  const { page, writes } = await desk(
    t,
    { support: "manage" },
    (key) =>
      ({
        "support/users": list(profile),
        "support/users/u1": profile,
        "support/users/u1/wallet": { errorStatus: 409, detail: "Already settled" },
      })[key],
    390,
  );
  await page.goto("/admin/support/users?id=u1");
  await page.getByText("Correct balance").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Reason for the audit log").fill(reason);
  await dialog.getByLabel("Token adjustment").fill("6");
  const button = dialog.getByRole("button", { name: /Confirm correct/ });
  assert.ok(await button.isDisabled());
  await dialog.getByLabel("Token adjustment").fill("4");
  await button.click();
  await dialog.getByText("Already settled").waitFor();
  assert.deepEqual(writes, [["POST", "support/users/u1/wallet", { amount: "4", reason }]]);
  assert.equal(await page.getByText("Delete account").count(), 0);
  await fits(page);
});
test("deleted user can be restored only with account management and a reason", async (t) => {
  const deleted = { ...profile, deleted_at: date, wipe_after: date };
  const { page, writes } = await desk(
    t,
    { support: "view", accounts: "manage" },
    (key) =>
      ({ "support/users": list(deleted), "support/users/u1": deleted, "support/users/u1/restore": profile })[
        key
      ],
  );
  await page.goto("/admin/support/users?id=u1");
  await page.getByText("Restore account", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  const button = dialog.getByRole("button", { name: /Confirm restore/ });
  assert.ok(await button.isDisabled());
  await dialog.getByLabel("Reason for the audit log").fill(reason);
  await button.click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [["POST", "support/users/u1/restore", { reason }]]);
});
test("blocked email list requires accounts management and confirmation before DELETE", async (t) => {
  const { page, writes } = await desk(
    t,
    { accounts: "manage" },
    (key, q, r) =>
      key === "support/blocked-emails"
        ? list({ id: 4, email: person.email, created_at: date, reason, blocked_by: "Admin" })
        : key === "support/blocked-emails/4"
          ? null
          : undefined,
    320,
  );
  await page.goto("/admin/support/blocked-emails");
  await page.getByRole("button", { name: "Unblock", exact: true }).click();
  assert.equal(writes.length, 0);
  await page.getByRole("button", { name: "Confirm unblock" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.deepEqual(writes, [["DELETE", "support/blocked-emails/4", null]]);
  await fits(page);
});
test("blocked addresses stay inaccessible to ordinary support managers", async (t) => {
  const { page } = await desk(t, { support: "manage" }, () => undefined);
  await page.goto("/admin/support/blocked-emails");
  await page.getByText("Access restricted").waitFor();
});
const payment = {
  reference: "ref-12",
  amount: 340000,
  status: "PENDING",
  created_at: date,
  person,
  email: person.email,
  state: "not_confirmed",
  options: ["goodwill", "ask", "decline"],
  tokens_due: "34",
  goodwill_needs_superuser: true,
  cases: [],
  resolutions: [],
};
test("payment limits, kobo conversion and confirmation before Paystack check", async (t) => {
  const { page, writes } = await desk(
    t,
    { support: "manage" },
    (key) =>
      ({
        "support/payments": list(payment),
        "support/payments/ref-12": payment,
        "support/payments/ref-12/check": { ...payment, found_at_paystack: false },
      })[key],
    390,
  );
  await page.goto("/admin/support/payments?id=ref-12");
  await page.getByRole("heading", { name: /3,400.00/ }).waitFor();
  assert.ok(await page.getByRole("button", { name: /Cover at Zuimi/ }).isDisabled());
  assert.equal(await page.getByText("Credit payment").count(), 0);
  await page.getByText("Check with Paystack").click();
  assert.equal(writes.length, 0);
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.deepEqual(writes, [["POST", "support/payments/ref-12/check", {}]]);
  await fits(page);
});
test("payment decisions send an audit reason separately from messages", async (t) => {
  const { page, writes } = await desk(
    t,
    { support: "manage" },
    (key) =>
      ({
        "support/payments": list(payment),
        "support/payments/ref-12": payment,
        "support/payments/ref-12/resolve": payment,
      })[key],
  );
  await page.goto("/admin/support/payments?id=ref-12");
  await page.getByText("Decline claim").click();
  const confirm = page.getByRole("button", { name: "Confirm", exact: true });
  assert.ok(await confirm.isDisabled());
  await page.getByLabel("Reason for the audit log").fill(reason);
  await confirm.click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.deepEqual(writes, [["POST", "support/payments/ref-12/resolve", { outcome: "decline", reason }]]);
});
test("film reports have no author, show evidence and can be reopened with a reason", async (t) => {
  const item = {
    id: "r1",
    target: { type: "film", title: "Test film", body: "" },
    author: null,
    reason: "Spam",
    report_count: 2,
    created_at: date,
  };
  let resolved = false;
  const { page, writes } = await desk(
    t,
    { reports: "manage" },
    (key, q) => {
      if (key === "community/report-review")
        return q.get("target") === "all"
          ? list({ ...item, resolved, decision: resolved ? "close_community" : "" })
          : undefined;
      if (key === "community/report-review/r1")
        return {
          ...item,
          reports: [{ id: "r1", reporter: "Femi", details: "Spam links", created_at: date }],
        };
      if (key.endsWith("/decide")) {
        resolved = true;
        return item;
      }
      if (key.endsWith("/reopen")) {
        resolved = false;
        return item;
      }
    },
    390,
  );
  await page.goto("/admin/reports");
  await page.getByText(/View evidence/).click();
  await page.getByText("Spam links").waitFor();
  await page.getByRole("button", { name: "Review", exact: true }).click();
  const dialog = page.getByRole("dialog");
  assert.deepEqual(await dialog.locator("option").allTextContents(), [
    "Dismiss report",
    "Close film community",
  ]);
  await dialog.getByLabel("Action").selectOption("close_community");
  await dialog.getByLabel("Reason for the audit log").fill(reason);
  await dialog.getByText("Confirm decision").click();
  await dialog.waitFor({ state: "hidden" });
  await page.getByLabel("Report status").selectOption("resolved");
  await page.getByRole("button", { name: "Undo decision" }).click();
  await dialog.getByLabel("Reason for the audit log").fill(reason);
  await dialog.getByText("Undo and reopen").click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [
    ["POST", "community/report-review/r1/decide", { decision: "close_community", reason }],
    ["POST", "community/report-review/r1/reopen", { reason }],
  ]);
  await fits(page);
});
test("a failed refresh keeps a half-written reply, and a refusal replaces the case", async (t) => {
  let status = 200;
  const { page } = await desk(
    t,
    { support: "manage" },
    (key) =>
      key === "support/cases"
        ? { ...list(ticket), open_count: 1 }
        : key === "support/cases/7"
          ? status === 200
            ? ticket
            : { errorStatus: status, detail: "Refused" }
          : undefined,
  );
  await page.goto("/admin/support?id=7");
  const reply = page.getByLabel("Reply to viewer");
  const refresh = page.getByRole("button", { name: "Refresh", exact: true });
  await reply.fill("Half an answer");
  status = 502;
  await refresh.click();
  await page.getByRole("button", { name: "Retry" }).waitFor();
  assert.equal(await reply.inputValue(), "Half an answer");
  status = 403;
  await refresh.click();
  await reply.waitFor({ state: "detached" });
});
test("searching the active inbox also finds closed cases", async (t) => {
  const asked = [];
  const { page } = await desk(t, { support: "view" }, (key, q) => {
    if (key !== "support/cases") return undefined;
    asked.push(q.get("status"));
    return { ...list(ticket), open_count: 1 };
  });
  await page.goto("/admin/support");
  const search = page.getByRole("searchbox");
  await search.fill("#7");
  await search.press("Enter");
  await page.waitForFunction(() => document.querySelector('[aria-label="Status"]').value === "all");
  await page.getByRole("link", { name: /Missing film/ }).waitFor();
  assert.equal(asked.at(-1), "all");
  await search.fill("");
  await page.waitForFunction(() => document.querySelector('[aria-label="Status"]').value === "current");
});
test("settling the last report on a page goes back to the page before", async (t) => {
  const item = {
    id: "r1",
    target: { type: "post", title: "", body: "Buy followers" },
    author: { id: "u1", name: "Test Viewer" },
    reason: "Spam",
    report_count: 1,
    created_at: date,
    resolved: false,
  };
  let settled = false;
  const { page } = await desk(t, { reports: "manage" }, (key, q) => {
    if (key.endsWith("/decide")) {
      settled = true;
      return { ...item, resolved: true };
    }
    if (q.get("page") !== "2") return { ...list({ ...item, id: "r0", reason: "Harassment" }), next: settled ? null : "2" };
    return settled ? { errorStatus: 404, detail: "Invalid page." } : { ...list(item), previous: "1" };
  });
  await page.goto("/admin/reports?page=2");
  await page.getByRole("button", { name: "Review", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Reason for the audit log").fill(reason);
  await dialog.getByText("Confirm decision").click();
  await page.getByText("Harassment").waitFor();
  await page.getByText(/Page 1/).waitFor();
});
test("a payment Paystack does not know is not reported as a success", async (t) => {
  const { page } = await desk(
    t,
    { support: "manage" },
    (key) =>
      ({
        "support/payments": list(payment),
        "support/payments/ref-12": payment,
        "support/payments/ref-12/check": { ...payment, found_at_paystack: false },
      })[key],
  );
  await page.goto("/admin/support/payments?id=ref-12");
  await page.getByText("Check with Paystack").click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByText("Paystack has no record of this payment.").waitFor();
});
test("support without catalog access gives a film by title, and phone sign-ups can reset a password", async (t) => {
  const phone = { ...profile, signup_method: "phone" };
  const { page, writes } = await desk(
    t,
    { support: "manage" },
    (key) =>
      ({
        "support/users": list(phone),
        "support/users/u1": phone,
        "support/users/u1/film": phone,
        "support/films": [{ id: "f1", title: "Lagos Nights" }],
      })[key],
  );
  await page.goto("/admin/support/users?id=u1");
  await page.getByText("Send password reset").waitFor();
  await page.getByText("Give film").click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("select").selectOption({ label: "Lagos Nights" });
  await dialog.getByLabel("Reason for the audit log").fill(reason);
  await dialog.getByRole("button", { name: "Confirm give film" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [["POST", "support/users/u1/film", { reason, film: "f1" }]]);
});
