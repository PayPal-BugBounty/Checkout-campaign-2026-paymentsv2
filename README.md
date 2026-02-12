# PayPal Payments V2 API Tester

A web-based testing tool for the [PayPal Payments V2 REST API](https://developer.paypal.com/docs/api/payments/v2/). Built for security testing and API debugging.

## Features

- **All 7 Payments V2 endpoints** — Authorizations (get/capture/void/reauthorize), Captures (get/refund), Refunds (get)
- **Custom credentials** — Input your own Client ID & Secret per session
- **Sandbox / Live toggle** — Switch environments instantly
- **Full HTTP debugging** — See every request/response header and body
- **cURL export** — Copy ready-to-use cURL commands
- **Idempotency & Auth Assertion** — PayPal-Request-Id and PayPal-Auth-Assertion header support

## Deploy to Vercel

```bash
# Clone and deploy
git clone <your-repo>
cd paypal-payments-v2-tester
vercel
```

Or connect the repo to Vercel via the dashboard — zero config needed.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Architecture

- **Next.js 14 App Router** with server-side API routes
- API proxy at `/api/paypal` handles OAuth token generation and all PayPal API calls server-side (avoids CORS)
- No secrets stored server-side — credentials are passed per-request from the client
- No database, no external dependencies beyond Next.js

## Security Notes

- Credentials are never persisted — they exist only in browser memory during the session
- The API route proxies requests server-side to avoid exposing tokens to the browser
- Auth tokens are scoped per-request and not cached
- Access tokens are redacted in debug output
