const { test } = require("node:test");
const assert = require("node:assert/strict");
const { dailyActivity, csv } = require("../features/dashboard/activity.ts");
test("Lagos midnight belongs to the new day, including across a year boundary", () => {
  const activity = dailyActivity(
    [
      "2026-12-31T22:59Z",
      "2026-12-31T23:00Z",
      "2027-01-01T05:00Z",
      "2026-12-29T20:00Z",
      "2026-12-27T00:00Z",
      "missing",
      "2027-01-01T19:00Z",
    ],
    2,
    Date.parse("2027-01-01T10:00Z"),
  );
  assert.deepEqual(activity, { current: [1, 2], previous: [1, 0], labels: ["2026-12-31", "2027-01-01"] });
});
test("exports preserve multiline fields and neutralise spreadsheet formulas", () => {
  assert.equal(
    csv([
      ["a,b", '"quoted"', "x\ny"],
      ["  =SUM(A1)", 0, "@name"],
    ]),
    '"a,b","""quoted""","x\ny"\r\n"\'  =SUM(A1)","0","\'@name"',
  );
});

test('support, moderation and account access remain independent', async () => {
  const { canVisitAdminPage, hasAdminPermission } = await import('../features/dashboard/permissions.ts');
  const user = permissions => ({ is_superuser: false, permissions });
  for (const path of ['/admin/support', '/admin/support/users', '/admin/support/payments']) {
    assert.equal(canVisitAdminPage(user({ support: 'view' }), path), true);
    assert.equal(canVisitAdminPage(user({ reports: 'manage', accounts: 'manage' }), path), false);
    assert.equal(canVisitAdminPage(null, path), false);
  }
  assert.equal(hasAdminPermission(user({ support: 'view' }), 'support', 'manage'), false);
  assert.equal(canVisitAdminPage(user({ support: 'manage' }), '/admin/reports'), false);
  const email = '/admin/support/blocked-emails';
  assert.equal(canVisitAdminPage(user({ support: 'manage', accounts: 'view' }), email), false);
  assert.equal(canVisitAdminPage(user({ accounts: 'manage' }), email), true);
  assert.equal(canVisitAdminPage({ is_superuser: true }, email), true);
});
