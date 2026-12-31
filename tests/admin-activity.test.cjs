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
