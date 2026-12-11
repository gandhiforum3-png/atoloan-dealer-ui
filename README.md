# atoloan-dealer-ui

This repo contains dealer portal ui related code.

Built on the same stack as `atoloan-ui`: React 19 + Vite 7, react-router-dom v7,
chart.js, react-markdown/remark-gfm, ESLint 9 (flat config), Vitest + Testing
Library for unit tests, Playwright for e2e, and a Docker/nginx deployment setup.

## Getting started

```bash
npm install
npm run dev        # start dev server at http://localhost:5173
npm run build       # production build to dist/
npm run lint         # eslint
npm run test:unit    # vitest
npm run test:e2e     # playwright (starts dev server automatically)
npm test              # unit + e2e
```

## Environment variables

- `.env.development` — `VITE_API_URL` for local dev
- `.env.production` — `VITE_API_URL` for production builds

## Signing in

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
