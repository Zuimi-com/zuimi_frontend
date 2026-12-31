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

async function viewer(t, films = [], purchases = [], posts = []) {
  const page = await open(t, 350);
  await page.context().addCookies([{ name: "zuimi_viewer_access", value: "local-fixture", url: baseURL }]);
  const responses = {
    movies: films,
    "movies/recommendations": films,
    "movies/my-purchases": purchases.map(movie => ({ movie })),
    "movies/library": { saved_movie_ids: [], playlists: [] },
    "user/profile": { full_name: "Test Viewer" },
    wallet: { balance: "120", user: "viewer" },
    notifications: { unread_count: 1, results: [] },
    "community/notifications/unread-count": { count: 0 },
    "community/feed": { results: posts, next: null },
  };
  await page.route("**/api/viewer/**", route => {
    const path = new URL(route.request().url()).pathname.replace("/api/viewer/backend/", "");
    return path in responses ? route.fulfill({ json: responses[path] }) : route.fulfill({ status: 404 });
  });
  await page.goto("/test", { timeout: 60000 });
  return page;
}

test("Navigation keeps the wallet, notifications and community reachable with an empty catalogue", async t => {
  const page = await viewer(t);
  await page.getByText(/Films are on their way/).waitFor();
  for (const width of [320, 390, 980, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const name of ["Wallet, Ƶ120", "Notifications, 1 unread", "Community", "My Library"]) {
      await page.getByRole("link", { name, exact: true }).waitFor();
    }
    await fits(page);
  }
});

function film(id, overrides = {}) {
  return {
    id, title: "The Weaver", genre_profiles_data: [{ name: "Drama", id: "g1" }],
    wide_image: "/cinema/welcome.webp", poster_image: "/cinema/posters/print-soft.webp",
    description: "A weaver returns to the palace with a claim that could divide the kingdom.",
    release_date: "2026-01-01", price: "45", duration: 126, watchable_on_web: true,
    actors: [], ...overrides,
  };
}

test("Spotlight respects ownership, requests confirmation and handles unavailable streams", async t => {
  const page = await viewer(t, [
    film("one", { trailer_url: "/missing-trailer.mp4" }),
    film("two", { title: "Second" }),
    film("three", { title: "Third", watchable_on_web: false, wide_image: null }),
  ], ["two", "three"]);
  const hero = page.getByRole("region", { name: "Featured films" });
  await hero.getByRole("button", { name: "Watch trailer" }).click();
  await page.getByRole("dialog", { name: "The Weaver trailer" }).waitFor();
  await page.keyboard.press("Escape");
  await hero.getByRole("button", { name: "Buy for Ƶ45" }).click();
  await page.getByRole("button", { name: "Confirm payment" }).waitFor();
  await page.getByText("Ƶ75", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await hero.getByRole("button", { name: "Show Second" }).click();
  assert.equal(await hero.getByText("Watch now").getAttribute("href"), "/test/watch/two");
  await hero.getByRole("button", { name: "Show Third" }).click();
  assert.equal(await hero.getByText("Open film").getAttribute("href"), "/test/films/three");
  assert.equal(await hero.getByText("Watch trailer").count(), 0);
  await fits(page);
});

test("Reduced motion disables rotation while manual selection and pause still work", async t => {
  const page = await viewer(t, [film("a"), film("b", { title: "Night Bus" })]);
  const select = page.getByRole("button", { name: "Show The Weaver" });
  await select.waitFor();
  assert.equal(await page.locator(".reel-time").count(), 0);
  await select.press("ArrowLeft");
  await page.getByRole("heading", { level: 1, name: "Night Bus" }).waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("button", { name: "Pause slideshow" }).click();
  await page.getByRole("button", { name: "Play slideshow" }).waitFor();
  assert.equal(await page.locator(".reel-time").evaluate(el => getComputedStyle(el).animationPlayState), "paused");
});

test("Saving and removing a featured film updates favourites using the library API", async t => {
  const page = await viewer(t, [film("a", { trailer_url: "/trailer.mp4" })]);
  const methods = [];
  await page.route("**/backend/movies/library/saved/a", route => {
    methods.push(route.request().method());
    return route.fulfill({ json: { saved: route.request().method() === "PUT" } });
  });
  const hero = page.getByRole("region", { name: "Featured films" });
  const add = hero.getByRole("button", { name: "Add The Weaver to favourites" });
  await add.waitFor();
  for (const width of [320, 350, 390, 1440]) {
    await page.setViewportSize({ width, height: 840 });
    assert.ok(await hero.locator(".tickets").evaluate(el => el.clientHeight <= 52), String(width));
    await fits(page);
  }
  await add.click();
  await page.getByRole("heading", { name: "Your favourites" }).waitFor();
  await hero.getByRole("button", { name: "Remove The Weaver from favourites" }).click();
  await add.waitFor();
  assert.deepEqual(methods, ["PUT", "DELETE"]);
});

test("Poster shelves scroll to more films and distinguish purchases from free titles", async t => {
  const films = Array.from({ length: 8 }, (_, i) => film(String(i), { title: "Film " + i, price: "0" }));
  const page = await viewer(t, films, ["0"]);
  const shelf = page.getByRole("region", { name: "New on Zuimi" });
  await shelf.getByText("Owned").waitFor();
  assert.equal(await shelf.getByText("Free").count(), 7);
  await shelf.getByRole("button", { name: "Next in New on Zuimi" }).click();
  await page.waitForFunction(() => [...document.querySelectorAll(".strip")].some(row => row.scrollLeft > 0));
  await fits(page);
});

test("Continue watching shows only unfinished, owned, web-playable titles", async t => {
  const page = await viewer(t, [
    film("a"), film("b", { watchable_on_web: false }), film("c"), film("d"),
  ], ["a", "b", "d"]);
  await page.evaluate(() => {
    localStorage.setItem("zuimi:recent:viewer", JSON.stringify(["a", "b", "c", "d"].map(id =>
      ({ id, duration: 600, seconds: id === "d" ? 595 : 240 }))));
  });
  await page.reload();
  const shelf = page.getByRole("region", { name: "Continue watching" });
  const resume = shelf.getByRole("link", { name: "Resume The Weaver, 6 min left" });
  assert.equal(await resume.getAttribute("href"), "/test/watch/a");
  assert.equal(await shelf.getByRole("link").count(), 1);
});

test("Browse by genre links keep the chosen filter while searching", async t => {
  const page = await viewer(t, [film("a"), film("b", { genre_profiles_data: [{ id: "g2", name: "Crime & Mystery" }] })]);
  await page.getByRole("link", { name: "Crime & Mystery", exact: true }).click();
  const filter = page.getByRole("button", { name: "Crime & Mystery", pressed: true });
  await filter.waitFor();
  await page.getByRole("searchbox").fill("weav");
  await page.waitForURL(/q=weav/);
  await filter.waitFor();
  await page.getByText("1 film for “weav”").waitFor();
  await page.getByRole("button", { name: "All films" }).click();
  await page.getByText("2 films for “weav”").waitFor();
});

test("The community feature excludes spoilers even when featured", async t => {
  const post = { film: { id: "a" }, author: { display_name: "Viewer" }, featured: true };
  const page = await viewer(t, [film("a")], [], [
    { ...post, id: "1", spoiler: true, title: "Hidden ending" },
    { ...post, id: "2", concealed: true, title: "Hidden scene" },
    { ...post, id: "3", title: "Costume design" },
  ]);
  const link = page.getByRole("link", { name: "Join the conversation" });
  assert.equal(await link.getAttribute("href"), "/test/community/posts/3");
  assert.equal(await page.getByText(/^Hidden/).count(), 0);
});

test("Automatic rotation advances, then pauses during a purchase", async t => {
  const page = await viewer(t, [film("a"), film("b", { title: "Night Bus" })]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const hero = page.getByRole("region", { name: "Featured films" });
  await hero.locator(".reel-time").waitFor();
  await page.waitForFunction(() => document.querySelector(".spotlight")?.dataset.playing === "true");
  await hero.locator(".reel-time").evaluate(el => el.getAnimations()[0].finish());
  await hero.getByRole("heading", { name: "Night Bus" }).waitFor();
  await hero.getByText("Buy for Ƶ45").click();
  await page.getByRole("dialog").waitFor();
  assert.equal(await hero.getAttribute("data-playing"), "false");
});

test("The public waitlist submits its original payload and clears on success", async t => {
  const page = await open(t, 375);
  let payload;
  await page.route("**/api/waitlist", route => {
    payload = route.request().postDataJSON();
    return route.fulfill({ json: { success: true } });
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Join the waitlist" }).click();
  await page.getByLabel("First Name").fill("Ada");
  await page.getByLabel("Last Name").fill("Test");
  await page.getByLabel("Email address").fill("ada@example.test");
  await page.getByRole("button", { name: "Join the Waitlist" }).click();
  await page.waitForFunction(() => document.querySelector("#contact input").value === "");
  assert.deepEqual(payload, { first_name: "Ada", last_name: "Test", email: "ada@example.test" });
});

test("Only confirmation sends a purchase and refreshes the featured action", async t => {
  const page = await viewer(t, [film("a")]);
  const purchases = [];
  await page.route("**/backend/movies/buy-movie", route => {
    purchases.push(route.request().postDataJSON());
    return route.fulfill({ json: {} });
  });
  await page.route("**/backend/movies/my-purchases", route => route.fulfill({ json: purchases }));
  const hero = page.getByRole("region", { name: "Featured films" });
  await hero.getByText("Buy for Ƶ45").click();
  await page.getByRole("dialog").waitFor();
  assert.deepEqual(purchases, []);
  await page.getByRole("button", { name: "Confirm payment" }).click();
  await page.getByRole("button", { name: "Watch later" }).click();
  await hero.getByText("Watch now").waitFor();
  assert.deepEqual(purchases, [{ movie: "a" }]);
});

const writer = { id: "writer", display_name: "Bola" };
const sharedFilm = film("movie");
const sharedPost = {
  id: "entry", film: sharedFilm, author: writer, body: "My take", created_at: "2026-01-05T00:00:00Z",
  reaction_count: 0, reply_count: 0, liked: false, spoiler: false, concealed: false,
};
const myPost = { ...sharedPost, author: { id: "viewer", display_name: "Test Viewer" }, body: "My first impression" };
const originalComment = {
  id: "reply", author: { id: "ada", display_name: "Ada" }, film: "movie", post: "entry",
  created_at: sharedPost.created_at, body: "I loved the costumes", reply_count: 0, depth: 1, reaction_count: 0,
};

async function community(t, posts = [sharedPost]) {
  const page = await viewer(t, [sharedFilm], [], posts);
  const mock = (path, json) => page.route("**/backend/" + path, route => route.fulfill({ json }));
  await mock("community/tracks*", { results: [], next: null });
  await mock("community/comments/reply", originalComment);
  await mock("community/posts/entry", sharedPost);
  await mock("community/comments?*", { results: [originalComment], next: null });
  await mock("movies/movie", sharedFilm);
  await mock("community/posts?*", { results: posts, next: null });
  await page.goto("/test/community", { timeout: 60000 });
  return page;
}

test("A quoted reply keeps its author, opens the exact comment and hides inaccessible originals", async t => {
  const page = await community(t, [
    { ...sharedPost, source: { kind: "comment", ...originalComment } },
    { ...sharedPost, id: "gone", is_repost: true, source: { unavailable: true }, body: "Reposted a comment." },
  ]);
  await page.getByText("The original is no longer available.").waitFor();
  assert.equal(await page.getByText("Reposted a comment.").count(), 0);
  await page.getByRole("link", { name: /Ada.*costumes/ }).click();
  await page.waitForURL("**/community/comments/reply");
  const link = page.getByRole("link", { name: "Open full discussion" });
  assert.equal(await link.getAttribute("href"), "/test/community/posts/entry");
  await fits(page);
});

async function interceptShares(page, source) {
  const writes = [];
  let active = false;
  await page.route("**/backend/community/posts/repost/" + source, route => {
    const method = route.request().method();
    if (method === "GET") return route.fulfill({ json: { reposted: active, count: Number(active) } });
    writes.push({ method, body: route.request().postDataJSON() });
    if (method === "DELETE") {
      active = false;
      return route.fulfill({ status: 204 });
    }
    if (method === "PUT") active = true;
    return route.fulfill({ status: 201, json: { ...sharedPost, id: "new" } });
  });
  return writes;
}

test("Community posts can be reposted immediately, undone or quoted with a spoiler", async t => {
  const page = await community(t);
  const writes = await interceptShares(page, "post/entry");
  const trigger = page.getByRole("button", { name: "Repost or quote post" });
  const dialog = page.getByRole("dialog");
  for (const name of ["Repost", "Undo repost", "Quote"]) {
    await trigger.click();
    await dialog.getByRole("button", { name, exact: true }).click();
    if (name !== "Quote") await dialog.waitFor({ state: "hidden" });
  }
  const submit = dialog.getByRole("button", { name: "Post quote" });
  await dialog.getByLabel("Your thoughts").fill("   ");
  assert.equal(await submit.isEnabled(), false);
  await dialog.getByLabel("Your thoughts").fill("  A great scene  ");
  await dialog.getByLabel("Contains a spoiler").check();
  await submit.click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes.map(w => w.method), ["PUT", "DELETE", "POST"]);
  assert.deepEqual(writes[2].body, { body: "A great scene", spoiler: true });
  await fits(page);
});

test("Quoting my own post keeps the original linked even if I already reposted it", async t => {
  const page = await community(t, [myPost]);
  const posts = [myPost];
  const writes = [];
  await page.route("**/backend/community/feed?*", route => route.fulfill({ json: { results: posts, next: null } }));
  await page.route("**/backend/community/posts/repost/post/entry", route => {
    const request = route.request();
    if (request.method() === "GET") return route.fulfill({ json: { reposted: true, count: 1 } });
    writes.push([request.method(), request.postDataJSON()]);
    const quote = { ...myPost, ...request.postDataJSON(), id: "second", source: { kind: "post", ...myPost } };
    posts.unshift(quote);
    return route.fulfill({ status: 201, json: quote });
  });
  await page.getByRole("button", { name: "Repost or quote post" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Undo repost" }).waitFor();
  await dialog.getByRole("button", { name: "Quote", exact: true }).click();
  await dialog.getByText(myPost.body).waitFor();
  await dialog.getByLabel("Your thoughts").fill("On second viewing");
  await dialog.getByRole("button", { name: "Post quote" }).click();
  const quote = page.getByRole("article").filter({ hasText: "On second viewing" });
  await quote.getByRole("link", { name: /Test Viewer.*My first impression/ }).waitFor();
  assert.equal(await quote.locator('a[href="/test/community/posts/entry"]').count(), 1);
  assert.equal(await page.getByText(myPost.body, { exact: true }).count(), 2);
  assert.deepEqual(writes, [["POST", { body: "On second viewing", spoiler: false }]]);
  await fits(page);
});

test("My own post menu opens the composer directly on cards and post details", async t => {
  const post = { ...myPost, spoiler: true, source: { kind: "comment", ...originalComment } };
  const page = await community(t, [post]);
  await page.route("**/backend/community/posts/entry", route => route.fulfill({ json: post }));
  const writes = await interceptShares(page, "post/entry");
  const dialog = page.getByRole("dialog");
  const openQuote = async () => {
    await page.getByRole("button", { name: "Options for this post" }).click();
    await dialog.getByRole("button", { name: "Edit post" }).waitFor();
    await dialog.getByRole("button", { name: "Quote post" }).click();
    await dialog.getByText(myPost.body).waitFor();
  };
  await openQuote();
  await dialog.getByLabel("Your thoughts").fill("Discard this");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  assert.deepEqual(writes, []);
  await page.getByRole("link", { name: /My first impression/ }).click();
  await page.waitForURL("**/community/posts/entry");
  await openQuote();
  assert.equal(await dialog.getByLabel("Your thoughts").inputValue(), "");
  assert.equal(await dialog.getByLabel("Includes a spoiler from the original").isDisabled(), true);
  await dialog.getByLabel("Your thoughts").fill("Another thought");
  await dialog.getByRole("button", { name: "Post quote" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [{ method: "POST", body: { body: "Another thought", spoiler: true } }]);
  await fits(page);
});

test("My posts lets me quote an older post missing from the feed", async t => {
  const page = await community(t);
  await page.route("**/backend/community/profiles/viewer", route => route.fulfill({
    json: { ...myPost.author, bio: "", follower_count: 0, following_count: 0 },
  }));
  await page.route("**/backend/community/posts?author=viewer&*", route =>
    route.fulfill({ json: { results: [myPost], next: null } }));
  const writes = await interceptShares(page, "post/entry");
  await page.getByRole("link", { name: "My posts" }).click();
  await page.waitForURL("**/community/people/viewer");
  await page.getByRole("button", { name: "Options for this post" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Quote post" }).click();
  await dialog.getByText(myPost.body).waitFor();
  await dialog.getByLabel("Your thoughts").fill("A year later");
  await dialog.getByRole("button", { name: "Post quote" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes, [{ method: "POST", body: { body: "A year later", spoiler: false } }]);
  await fits(page);
});

test("A quoted reply targets the comment itself and a failed quote retains its draft", async t => {
  const page = await community(t);
  const writes = await interceptShares(page, "comment/reply");
  await page.route("**/backend/community/posts/repost/comment/reply", route => {
    if (route.request().method() !== "POST") return route.fallback();
    return route.fulfill({ status: 403, json: { detail: "Posting is restricted." } });
  });
  await page.goto("/test/community/posts/entry");
  const trigger = page.getByRole("button", { name: "Repost or quote comment" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Repost", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(writes[0].method, "PUT");
  await trigger.click();
  await dialog.getByRole("button", { name: "Quote" }).click();
  await dialog.getByText("I loved the costumes").waitFor();
  await dialog.getByLabel("Your thoughts").fill("Same here");
  await dialog.getByRole("button", { name: "Post quote" }).click();
  await dialog.getByText("Posting is restricted.").waitFor();
  assert.equal(await dialog.getByLabel("Your thoughts").inputValue(), "Same here");
  await fits(page);
});

test("The spotlight quote composer keeps the selected film while typing and film details support repost", async t => {
  const page = await community(t);
  const writes = await interceptShares(page, "film/movie");
  await page.goto("/test");
  const hero = page.getByRole("region", { name: "Featured films" });
  await hero.getByRole("button", { name: "Repost or quote film" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Quote" }).click();
  await dialog.getByText("The Weaver", { exact: true }).waitFor();
  await dialog.getByLabel("Your thoughts").fill("A film worth seeing.");
  await dialog.getByRole("button", { name: "Post quote" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes[0], { method: "POST", body: { body: "A film worth seeing.", spoiler: false } });
  await page.goto("/test/films/movie");
  await page.getByRole("button", { name: "Repost or quote film" }).first().click();
  await dialog.getByRole("button", { name: "Repost", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(writes[1].method, "PUT");
  await fits(page);
});

test("Reposting a film from a poster stays on the page and matches Discover", async t => {
  const page = await viewer(t, [sharedFilm]);
  const writes = await interceptShares(page, "film/movie");
  const shelf = page.getByRole("region", { name: "New on Zuimi" });
  await shelf.getByRole("button", { name: "Repost or quote film" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Repost", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(new URL(page.url()).pathname, "/test");
  await page.getByRole("link", { name: "Discover", exact: true }).click();
  await page.getByRole("heading", { name: "Discover", exact: true }).waitFor();
  await page.getByRole("button", { name: "Repost or quote film" }).click();
  await dialog.getByRole("button", { name: "Undo repost" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(writes.map(w => w.method), ["PUT", "DELETE"]);
  await fits(page);
});

test("Late recommendations cannot switch a film mid-quote and cancellation sends nothing", async t => {
  const page = await viewer(t, [sharedFilm]);
  const writes = await interceptShares(page, "film/movie");
  let release;
  const response = new Promise(resolve => { release = resolve; });
  await page.route("**/backend/movies/recommendations?*", async route => {
    await response;
    await route.fulfill({ json: [film("other", { title: "A different film" }), sharedFilm] });
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  const hero = page.getByRole("region", { name: "Featured films" });
  await hero.getByRole("button", { name: "Repost or quote film" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Quote" }).click();
  await dialog.getByLabel("Your thoughts").fill("Draft for The Weaver");
  release();
  await hero.locator(".reel").waitFor();
  await dialog.getByText("The Weaver", { exact: true }).waitFor();
  await dialog.getByLabel("Your thoughts").press("ArrowLeft");
  assert.equal(await dialog.getByLabel("Your thoughts").inputValue(), "Draft for The Weaver");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await hero.getByRole("heading", { name: "A different film" }).waitFor();
  assert.deepEqual(writes, []);
});
