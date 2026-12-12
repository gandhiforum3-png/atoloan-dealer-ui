# atoloan-dealer-ui

Two sites from one codebase, chosen at build time by `VITE_SITE`:

| `VITE_SITE` | Site | Host | API (`VITE_API_URL`) | App |
|---|---|---|---|---|
| `dealer` (default) | Dealer Hub, for dealerships | `dealer.<domain>` | `dealer-api.<domain>` | `src/App.jsx` |
| `admin` | The staff site, for Atoloan staff (auth plan step 5c) | `admin.<domain>` | `admin-api.<domain>` | `src/admin/AdminApp.jsx` |

Both APIs are dealer-hub-backend, each behind its own gateway. `src/main.jsx` loads only the
chosen app, so neither build contains the other's pages. Shared components, pages' styles and
API modules live once under `src/`; staff-only pages are in `src/admin/pages/`.

Built on the same stack as `atoloan-ui`: React 19 + Vite 7, react-router-dom v7,
chart.js, react-markdown/remark-gfm, ESLint 9 (flat config), Vitest + Testing
Library for unit tests, Playwright for e2e, and a Docker/nginx deployment setup.

## Getting started

```bash
npm install
npm run dev        # Dealer Hub dev server at http://localhost:5175
npm run dev:admin  # the staff site at http://localhost:5176
npm run build       # production build of Dealer Hub to dist/
npm run build:admin # production build of the staff site to dist/
npm run lint         # eslint
npm run test:unit    # vitest
npm run test:e2e     # playwright (starts dev server automatically)
npm test              # unit + e2e
```

## Environment variables

- `.env.development` — `VITE_API_URL` for local dev (both sites use the local dealer-hub)
- `.env.production` — `VITE_API_URL` for Dealer Hub production builds
- `VITE_SITE` — `dealer` (default) or `admin`; a Docker build arg

```bash
docker build -t gandhiforum3/atoloan-dealer-ui:<env> --build-arg VITE_API_URL=https://dealer-api.<domain> .
docker build -t gandhiforum3/atoloan-admin-ui:<env> --build-arg VITE_SITE=admin \
  --build-arg VITE_API_URL=https://admin-api.<domain> .
```

## Signing in

Staff sign in the same way on the staff site, with a passkey only, through the staff gateway on
`admin-api.<domain>` (who is signed in: `GET /admin/me`). A new staff member gets an emailed
invite link to register their passkey; the Staff page sends invites, deactivates and resets.

Dealers sign in at `auth.<domain>` through the gateway (oauth2-proxy) on
`dealer-api.<domain>`: the login page's button goes to `/oauth2/start`, sign-out to
`/oauth2/sign_out`. The gateway keeps the session and adds the dealer's access token to every
API call, so this site never sees a password. A 401 from any call signs the dealer out.

Locally there is no gateway, and a deployed `dealer-api` won't work from localhost: its
session cookie is `SameSite=Strict` and its CORS allows only `dealer.<domain>`. To sign in
locally, run atoloans-auth's stack (Hydra, atoloans-auth, the dealer oauth2-proxy) behind
an ingress or nginx that serves this site and `dealer-api` on one site. That proxy must ask
the oauth2-proxy's `/oauth2/auth` before each API call, as
`gateway-dealer-api-aws-<env>.yaml` does. Then point `VITE_API_URL` at it. For UI-only work,
the unit tests mock the API.

## Deployment

`Dockerfile` builds the app with Vite and serves the static output via nginx
(`nginx.conf` includes SPA fallback routing and gzip compression).
