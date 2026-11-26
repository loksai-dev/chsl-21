# CHSL 21-Day Sprint

A personal study site for SSC CHSL Tier 1: a 21-day plan, daily important questions, tables 1–20, squares and cubes 1–30, a speed drill and a mock-test log.

Log in with a mobile number and a 4–6 digit PIN to save progress to your account, so it follows you to any device. Everything runs on Vercel: static pages, three serverless functions in `api/`, and an Upstash Redis database from the Vercel Marketplace. No SMS is sent, so it costs nothing on the free plans.

## Deploy on Vercel

1. Import this repo on Vercel (Framework preset: **Other**) and deploy.
2. In the project, open **Storage → Create Database → Upstash (Redis)**, pick the free plan and connect it to this project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically.
3. Redeploy once so the functions pick up the new variables.

## How login works

- First login with a number creates the account with that PIN. Later logins need the same PIN.
- PINs are stored as salted scrypt hashes, never in plain text.
- 5 wrong PINs lock the number for 15 minutes.
- Sessions last 60 days per device. Logging out clears progress from that device; it stays in the account.
- The number is not verified by SMS, and a forgotten PIN can't be recovered (delete the `user:<number>` key in the Upstash console to reset it).

## API

| Route | Method | Purpose |
|---|---|---|
| `/api/login` | POST `{phone, pin}` | Create account or log in; returns a session token |
| `/api/data` | GET / PUT `{data}` | Read or save progress (needs `Authorization: Bearer <token>`) |
| `/api/logout` | POST | End this device's session |
