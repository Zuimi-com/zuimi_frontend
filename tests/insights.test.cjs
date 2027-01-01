const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

function load(file) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  Function("require", "module", "exports", code)(() => ({}), mod, mod.exports);
  return mod.exports;
}
const core = load("lib/viewer/insights/recorder.ts");
const { screenFor } = load("lib/viewer/insights/screens.ts");

const YES = { choice: "yes" };
function setup(saved = YES, answer = () => ({ status: 200, tracking: true })) {
  let time = Date.parse("2027-01-01T10:00:00Z");
  let id = 0;
  const posts = [];
  let state;
  const recorder = core.createRecorder(
    {
      platform: "web", now: () => time, uuid: () => `id-${++id}`, save: (value) => { state = value; },
      post: async (batch) => { posts.push(structuredClone(batch)); return answer(batch); },
    },
    saved,
  );
  return {
    recorder, posts, sent: () => posts.flatMap((batch) => batch.events), saved: () => state,
    /** Time passes with the app open. */
    use(seconds) { for (let left = seconds; left > 0; left -= 5) { time += Math.min(left, 5) * 1000; recorder.tick(); } },
    skip(seconds) { time += seconds * 1000; },
  };
}
const settled = () => new Promise((resolve) => setImmediate(resolve));
const last = (h) => h.sent().at(-1);

test("only time in view counts", async () => {
  const h = setup();
  const live = h.recorder.start({ kind: "screen", screen: "home" });
  h.use(20);
  h.recorder.setVisible(false);
  h.skip(600);
  h.recorder.setVisible(true);
  h.use(10);
  live.end();
  await h.recorder.flush();
  assert.equal(last(h).seconds, 30);
  assert.equal(new Set(h.sent().map((event) => event.key)).size, 1);
});

test("a computer that slept was not being used", () => {
  const h = setup();
  const live = h.recorder.start({ kind: "screen", screen: "home" });
  h.use(10);
  h.skip(7200);
  assert.ok(live.seconds() <= 25, String(live.seconds()));
});

test("half an hour away starts another visit and another look at the screen", async () => {
  const h = setup();
  h.recorder.start({ kind: "screen", screen: "home" });
  h.use(10);
  h.recorder.setVisible(false);
  await settled();
  h.skip(31 * 60);
  h.recorder.setVisible(true);
  h.use(10);
  await h.recorder.flush();
  const [first, second] = [h.sent()[0], last(h)];
  assert.notEqual(first.key, second.key);
  assert.notEqual(first.visit, second.visit);
  assert.deepEqual([first.seconds, second.seconds], [10, 10]);
});

test("pages passed through are not screen views", async () => {
  const h = setup();
  h.recorder.start({ kind: "screen", screen: "home" }).end();
  await h.recorder.flush();
  assert.equal(h.posts.length, 0);
});

test("events wait for the connection and survive a restart", async () => {
  const down = setup(YES, () => { throw Error("offline"); });
  const live = down.recorder.start({ kind: "screen", screen: "home" });
  down.use(5);
  live.end();
  await down.recorder.flush();
  const again = setup(down.saved());
  await again.recorder.flush();
  assert.equal(last(again).seconds, 5);
  assert.equal(again.posts[0].visitor, down.posts[0].visitor);
  assert.equal(again.saved().queue.length, 0);
});

test("a refused batch is dropped and a busy server is tried again", async () => {
  for (const [status, left] of [[400, 0], [401, 1], [429, 1], [502, 1]]) {
    const h = setup(YES, () => ({ status }));
    const live = h.recorder.start({ kind: "screen", screen: "home" });
    h.skip(2);
    live.end();
    await h.recorder.flush();
    assert.equal(h.saved().queue.length, left, String(status));
  }
});

test("an event that grew while it was being sent is sent again", async () => {
  let release;
  const waiting = new Promise((resolve) => { release = resolve; });
  let first = true;
  const h = setup(YES, async () => {
    if (first) { first = false; await waiting; }
    return { status: 200, tracking: true };
  });
  const live = h.recorder.start({ kind: "screen", screen: "home" });
  h.use(5);
  const sending = h.recorder.flush();
  h.use(5);
  live.end();
  release();
  await sending;
  assert.deepEqual(h.sent().map((event) => event.seconds), [5, 10]);
});

test("nothing is recorded, sent or given an ID before a yes", async () => {
  for (const choice of [undefined, null, "no"]) {
    const h = setup({ choice, visitor: "before", queue: [{ key: "old" }] });
    const purchase = core.trackTokenPurchase(h.recorder);
    h.recorder.start({ kind: "screen", screen: "home" });
    purchase.typed(100);
    h.use(120);
    purchase.end();
    h.recorder.setVisible(false);
    await h.recorder.flush();
    assert.equal(h.posts.length, 0);
    assert.deepEqual(h.saved(), { choice: choice ?? null });
  }
});

test("after a yes only what follows counts", async () => {
  const h = setup({});
  const seen = [];
  h.recorder.watch(() => seen.push(h.recorder.choice()));
  const live = h.recorder.start({ kind: "screen", screen: "home" });
  const trailer = core.trackPlay(h.recorder, "trailer", "film-1");
  trailer.sample(0, 100, "playing");
  h.use(60);
  h.recorder.setChoice("yes");
  h.use(10);
  trailer.sample(70, 100, "playing");
  trailer.end();
  live.end();
  await h.recorder.flush();
  assert.deepEqual(seen, ["yes"]);
  assert.deepEqual([...new Set(h.sent().map((event) => event.kind))], ["screen"]);
  assert.equal(last(h).seconds, 10);
  assert.ok(h.posts.every((batch) => batch.agreed === true));
});

test("the next person on the device is asked for themselves", () => {
  const h = setup();
  h.recorder.forget();
  assert.equal(h.recorder.choice(), null);
  assert.deepEqual(h.saved(), { choice: null });
});

test("the off switch stops everything, wherever it was used", async () => {
  const h = setup(YES, () => ({ status: 200, tracking: false }));
  h.recorder.start({ kind: "screen", screen: "home" });
  h.use(60);
  await settled();
  assert.ok(h.recorder.isOff());
  const before = h.posts.length;
  h.use(200);
  await h.recorder.flush();
  assert.equal(h.posts.length, before);
  assert.ok(setup(h.saved()).recorder.isOff());
});

test("signing out starts a new visitor with nothing waiting", async () => {
  const h = setup({ ...YES, visitor: "before", queue: [] });
  const live = h.recorder.start({ kind: "screen", screen: "settings" });
  h.skip(5);
  live.end();
  h.recorder.forget();
  await h.recorder.flush();
  assert.equal(h.posts.length, 0);
  assert.notEqual(h.saved().visitor, "before");
});

test("a play knows how far it got, apart from how long it ran", async () => {
  const h = setup();
  const play = core.trackPlay(h.recorder, "trailer", "film-1");
  play.sample(0, 100, "playing");
  h.use(20);
  play.sample(20, 100, "paused");
  h.use(60);
  play.sample(90, 100, "paused"); // Dragged ahead while paused: not played.
  play.sample(30, 100, "playing");
  h.use(5);
  play.sample(35, 100, "loading");
  h.use(40);
  play.sample(35, 100, "playing");
  h.use(5);
  play.sample(40, 100, "playing");
  play.end();
  await h.recorder.flush();
  assert.deepEqual(
    [last(h).seconds, last(h).reached, last(h).length, last(h).details], [30, 40, 100, { pauses: 1, replays: 0 }],
  );
});

test("finishing is not a pause, and starting over is a replay", async () => {
  const h = setup();
  const play = core.trackPlay(h.recorder, "trailer", "film-1");
  play.sample(50, 100, "playing");
  h.skip(1);
  play.sample(100, 100, "paused");
  play.sample(1, 100, "playing");
  play.end();
  await h.recorder.flush();
  assert.deepEqual([last(h).reached, last(h).details], [100, { pauses: 0, replays: 1 }]);
});

test("a token purchase shows where the time went", async () => {
  const h = setup();
  const purchase = core.trackTokenPurchase(h.recorder, "film-1");
  h.use(5);
  purchase.typed(0);
  purchase.typed(158.59);
  h.use(20);
  purchase.confirmed();
  purchase.left("PS_1");
  h.use(90);
  purchase.cameBack(90);
  purchase.failed();
  h.use(5);
  purchase.end();
  await h.recorder.flush();
  assert.equal(last(h).seconds, 30);
  assert.deepEqual(last(h).details, {
    step: "checkout", first_input: 5, changes: 2, amount: 158.59, decided: 25, references: ["PS_1"],
    checkout_seconds: 90, errors: 1,
  });
});

test("a payment answered after the screen closed is still recorded", async () => {
  const h = setup();
  const purchase = core.trackTokenPurchase(h.recorder);
  h.use(5);
  purchase.left("PS_1");
  purchase.end();
  h.skip(40);
  purchase.cameBack(40);
  await h.recorder.flush();
  assert.deepEqual([h.sent().length, last(h).seconds, last(h).details.checkout_seconds], [1, 5, 40]);
});

test("storage that answers late brings back the visitor, the switch and what was waiting", async () => {
  const waiting = { key: "old", visit: "v", kind: "screen", screen: "home", seconds: 3, details: {}, at: "2027-01-01T09:59:00Z" };
  const earlier = { visitor: "me", visit: "v", seenAt: Date.parse("2027-01-01T09:55:00Z"), choice: "yes", queue: [waiting] };
  const h = setup({});
  const live = h.recorder.start({ kind: "screen", screen: "discover" });
  h.recorder.restore(earlier);
  h.use(5);
  live.end();
  await h.recorder.flush();
  assert.deepEqual(h.sent().map((event) => [event.screen, event.visit]), [["home", "v"], ["discover", "v"]]);
  assert.equal(h.posts[0].visitor, "me");
  for (const choice of ["no", null, undefined]) {
    const off = setup({});
    off.recorder.restore({ ...earlier, choice });
    await off.recorder.flush();
    assert.equal(off.posts.length, 0);
    assert.deepEqual(off.saved(), { choice: choice ?? null });
  }
});

test("every viewer page has a screen name", () => {
  const film = "0b8f2a52-9a0e-4b5c-9d27-0f6f2f5b7a11";
  for (const [path, expected] of Object.entries({
    "/test": { screen: "home" }, "/test/discover": { screen: "discover" }, [`/test/films/${film}`]: { screen: "film", film },
    [`/test/watch/${film}`]: { screen: "watch", film }, [`/test/me/playlists/${film}`]: { screen: "library" },
    "/test/wallet/buy": { screen: "buy_tokens" }, "/test/wallet/return": { screen: "buy_tokens" }, "/test/wallet/share": { screen: "wallet" },
    "/test/settings/security": { screen: "settings" }, "/test/sign-up": { screen: "sign_up" }, "/test/setup": { screen: "setup" },
  })) assert.deepEqual(screenFor(path), expected, path);
  assert.equal(screenFor("/test/unknown"), null);
});
