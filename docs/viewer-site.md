# Viewer site (`/test/`)

Viewers can sign up, buy films, watch them, and use their wallet, library and the community
on the web. The public homepage at `/` links to the viewer at `/test`, creator applications at
`/creators/apply` and the waitlist at `/#contact`.
Signed-out visitors only reach the welcome, sign-up, sign-in and password pages.

## Homepage content

The public poster deck and welcome artwork in `public/cinema` are concept illustrations.
Replace the prints and their captions in `features/landing/hero-section.tsx` together when
launch titles are confirmed. They do not create catalogue entries or payment links.

The signed-in spotlight uses up to four recommendations, falling back to the film list.
Supply landscape artwork, a portrait poster and a trailer URL for each release. A missing
trailer leads to film details. Favourites use the same account library as the mobile app.
The community feature skips concealed posts and spoilers.

Continue watching keeps up to 20 recent film IDs and timings per account in browser storage.
Clearing site data removes this list. Unowned, unavailable and at least 95% complete films
are omitted. The playback service still authorizes each session and supplies the resume time.

## Get help

`/test/help` lists someone's messages to support, `/test/help/new` starts one and `/test/help/<case>` is the conversation.
Settings, the wallet and an unconfirmed payment link to it, and a support notification opens its conversation.
Pictures need Cloudinary on the core API; messages work without it.

## Settings

| Where | Setting | Value |
| --- | --- | --- |
| This site | `NEXT_PUBLIC_BACKEND_URL` | The core API, ending in `/api` |
| This site | `STREAM_API_URL` | The streaming service, for example `https://stream.zuimi.com`. Required in production |
| Streaming service | `HLS_GATEWAY_ENABLED` | `true` |
| Streaming service | `WEB_ALLOWED_ORIGINS` | This site's addresses, comma separated, scheme included |
| Core API | `MEDIA_PIPELINE_AB_WATERMARKING` | `True`, then process each film again and publish it |
| Core API | `FRONTEND_URL` | This site's address, so Paystack can send people back |

A film plays here only when its published version carries the invisible watermark and the
gateway is on. Every other film says it isn't available on the web yet.

Deploy the core API (with its migrations) and the streaming service before this site, and
before a mobile release that keeps favourites and playlists on the account.

## How it fits together

- `middleware.ts` sends signed-out visitors to `/test/welcome`.
- The browser never sees the API tokens. They stay in httpOnly cookies, and
  `app/api/viewer/*` adds them to requests. `lib/server/viewer-routes.ts` lists every backend
  route the site may call; a new screen that needs another route must add it there.
- `app/api/viewer/stream` always tells the streaming service that the viewer is on the web,
  which is what makes it refuse films without the watermark.
- The page itself loads the signed video segments from the streaming service.

## Checks

```bash
npx tsc --noEmit -p .
npm run test:viewer
npm run build
```

Run the browser checks on a local build with Chromium installed. In one terminal run
`npm run start -- -H 127.0.0.1 -p 3303` after the build. In another run `npm run test:cinema`.
Set `ZUIMI_BROWSER_PATH` to use a system Chromium executable, or install the Playwright
browser with `npx playwright install chromium`. The tests use fixture accounts and intercept
viewer and waitlist requests. Verify real media delivery and payment settlement separately
in a configured test environment.
