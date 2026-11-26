# CHSL 21-Day Sprint

A personal study site for SSC CHSL Tier 1: a 21-day plan, daily important questions, tables 1–20, squares and cubes 1–30, a speed drill and a mock-test log.

Log in with a mobile number and a 4–6 digit PIN to save progress to your account, so it follows you to any device. Everything runs on Vercel alone: static pages, serverless functions in `api/`, and a private **Vercel Blob** store. No outside database and no SMS, so it costs nothing on the free plan.

## Deploy on Vercel

1. Import this repo on Vercel (Framework preset: **Other**) and deploy.
2. In the project, open **Storage → Create → Blob**, choose **Private** access, and connect it to this project.
3. Redeploy once so the functions can reach the store.

## How login works

- First login with a number creates the account with that PIN. Later logins need the same PIN.
- PINs are stored as salted scrypt hashes; files are named by a hash of the number, not the number itself.
- 5 wrong PINs lock the number for 15 minutes.
- Login tokens are signed and last 60 days per device. Logging out clears progress from that device; it stays in the account.
- The number is not verified by SMS, and a forgotten PIN can't be recovered: delete that user's file under `users/` in the Blob store to reset it.

## API

| Route | Method | Purpose |
|---|---|---|
| `/api/login` | POST `{phone, pin}` | Create account or log in; returns a session token |
| `/api/data` | GET / PUT `{data}` | Read or save progress (needs `Authorization: Bearer <token>`) |
| `/api/logout` | POST | Log out (the browser forgets its token) |
