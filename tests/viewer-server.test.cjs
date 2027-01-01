const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

function load(file, modules = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  Function("require", "module", "exports", "fetch", code)(
    (id) => {
      if (id in modules) return modules[id];
      if (id === "server-only") return {};
      throw Error(id);
    },
    mod,
    mod.exports,
    modules.fetch,
  );
  return mod.exports;
}

function session(fetch) {
  const values = new Map([["zuimi_viewer_access", "expired"], ["zuimi_viewer_refresh", "refresh"]]);
  const store = {
    get: (name) => (values.has(name) ? { value: values.get(name) } : undefined),
    set: (name, value) => values.set(name, value),
    delete: (name) => values.delete(name),
  };
  const api = load("lib/server/viewer-session.ts", {
    "next/headers": { cookies: async () => store },
    "@/lib/get-api-base-url": { getApiBaseUrl: () => "http://qa.test/api" },
    fetch,
  });
  return { api, values };
}

const FILM = "0b8f2a52-9a0e-4b5c-9d27-0f6f2f5b7a11";

test("viewers reach their own routes only", () => {
  const { isViewerRoute } = load("lib/server/viewer-routes.ts");
  const allowed = [
    ["GET", "movies"], ["GET", `movies/${FILM}`], ["POST", "movies/buy-movie"], ["GET", "movies/library"],
    ["PUT", `movies/library/saved/${FILM}`], ["GET", "wallet"], ["POST", "wallet/friends/requests/12/respond"],
    ["PATCH", "community/profiles/me"], ["GET", `community/profiles/${FILM}/followers`],
    ["POST", `notifications/${FILM}/read`], ["PUT", `community/posts/${FILM}/like`],
    ["GET", "support/my-cases"], ["POST", "support/my-cases"], ["GET", "support/my-cases/12"], ["POST", "support/my-cases/12/reply"],
    ["GET", "support/my-cases/payments"], ["GET", "insights/choice"], ["PUT", "insights/choice"],
  ];
  for (const [method, path] of allowed) assert.ok(isViewerRoute(method, path.split("/")), `${method} ${path}`);
  const refused = [
    ["POST", "movies/upload"], ["PUT", `movies/admin/movies/${FILM}/wide-image`], ["GET", "movies/admin/media/assets"],
    ["POST", "movies/internal/entitlement"], ["GET", "community/moderation/reports"], ["POST", "community/moderation"],
    ["DELETE", `movies/${FILM}`], ["POST", "wallet/buy"], ["GET", "dashboard-admins"], ["GET", "wallet/../movies/upload"],
    ["GET", "login"], ["GET", "community/verification-requests/review-queue"], ["GET", ""],
    ["GET", "support/cases"], ["GET", "support/users"], ["POST", "support/payments/PS_1/resolve"],
    ["DELETE", "support/my-cases/12"], ["GET", "support/my-cases/../users"], ["POST", "support/my-cases/payments"],
    ["GET", "insights/report"],
  ];
  for (const [method, path] of refused) assert.ok(!isViewerRoute(method, path.split("/")), `${method} ${path}`);
});

test("an expired session is refreshed once and the request retried", async () => {
  const calls = [];
  const { api, values } = session(async (url, init) => {
    calls.push(url);
    if (url.endsWith("/token/generate-access-token/")) return Response.json({ access: "fresh", refresh: "rotated" });
    return init.headers.Authorization === "Bearer fresh" ? Response.json({ ok: 1 }) : Response.json({}, { status: 401 });
  });
  assert.equal((await api.fetchWithViewerSession("/wallet/")).status, 200);
  assert.equal(calls.length, 3);
  assert.equal(values.get("zuimi_viewer_refresh"), "rotated");
});

test("a rejected refresh signs the viewer out", async () => {
  const { api, values } = session(async () => Response.json({}, { status: 401 }));
  assert.equal((await api.fetchWithViewerSession("/wallet/")).status, 401);
  assert.equal(values.size, 0);
});

test("an outage while refreshing keeps the viewer signed in", async () => {
  const { api, values } = session(async (url) =>
    Response.json({}, { status: url.endsWith("/token/generate-access-token/") ? 503 : 401 }),
  );
  await assert.rejects(api.fetchWithViewerSession("/wallet/"));
  assert.equal(values.get("zuimi_viewer_refresh"), "refresh");
});

test("the viewer address comes from the reverse proxy and must look like one", () => {
  const { viewerAddress } = load("lib/server/stream-api.ts");
  assert.equal(viewerAddress(new Headers({ "x-forwarded-for": "41.58.1.2, 10.0.0.1" })), "41.58.1.2");
  assert.equal(viewerAddress(new Headers({ "x-real-ip": "2c0f:f2a0::1", "x-forwarded-for": "1.1.1.1" })), "2c0f:f2a0::1");
  assert.equal(viewerAddress(new Headers({ "x-forwarded-for": "<script>" })), null);
  assert.equal(viewerAddress(new Headers()), null);
});

test("recent viewing is account-specific, newest first, bounded and safe to lose", () => {
  const values = new Map();
  const saved = Object.getOwnPropertyDescriptor(global, "localStorage");
  Object.defineProperty(global, "localStorage", { configurable: true, value: {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
  } });
  try {
    const { recentFilms, recordViewing } = load("lib/viewer/recent.ts");
    const save = (id, seconds, duration = 100) => recordViewing("alice", { id, seconds, duration });
    for (let i = 0; i < 30; i++) save(String(i), 30);
    assert.equal(recentFilms("alice").length, 20);
    assert.deepEqual(recentFilms("bob"), []);
    assert.deepEqual(recentFilms(), []);
    save("18", 94);
    save("18", 0, 0);
    assert.deepEqual(recentFilms("alice")[0], { id: "18", seconds: 94, duration: 100 });
    save("18", 95);
    assert.equal(recentFilms("alice").some(item => item.id === "18"), false);
    values.set("zuimi:recent:alice", "invalid");
    assert.deepEqual(recentFilms("alice"), []);
    Object.defineProperty(global, "localStorage", { get() { throw Error("disabled"); } });
    assert.doesNotThrow(() => save("abc", 30));
  } finally {
    if (saved) Object.defineProperty(global, "localStorage", saved);
    else delete global.localStorage;
  }
});

test("repost proxy permits only supported targets and verbs", () => {
  const { isViewerRoute } = load("lib/server/viewer-routes.ts");
  for (const kind of ["film", "post", "comment"]) {
    const path = ["community", "posts", "repost", kind, FILM];
    for (const method of ["GET", "PUT", "POST", "DELETE"]) assert.ok(isViewerRoute(method, path));
    assert.equal(isViewerRoute("PATCH", path), false);
    assert.equal(isViewerRoute("PUT", [...path, "extra"]), false);
  }
  assert.equal(isViewerRoute("POST", ["community", "posts", "repost", "profile", FILM]), false);
});
