# Viewer site (`/test/`)

Viewers can sign up, buy films, watch them, and use their wallet, library and the community
on the web. It all lives under `/test/`; the landing and waitlist pages are unchanged.
Signed-out visitors only reach the welcome, sign-up, sign-in and password pages.

## Settings

| Where | Setting | Value |
| --- | --- | --- |
| This site | `NEXT_PUBLIC_BACKEND_URL` | The core API, ending in `/api` |
| This site | `STREAM_API_URL` | The streaming service, for example `https://stream.zuimi.com`. Required in production |
| Streaming service | `HLS_GATEWAY_ENABLED` | `true` |
| Streaming service | `WEB_ALLOWED_ORIGINS` | This site's addresses, comma separated, scheme included |
| Core API | `MEDIA_PIPELINE_AB_WATERMARKING` | `True`, then process each film again and publish it |
| Core API | `FRONTEND_URL` or `PAYSTACK_ALLOWED_CALLBACK_DOMAINS` | Must cover this site, so Paystack can send people back |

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
