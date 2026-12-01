# Security

HatuaCare holds ward notes about real patients, so security problems matter. Thank you for taking the time to report one.

## Reporting a problem

Please report it privately, not in a public issue:

1. Open the **Security** tab of this repository.
2. Choose **Report a vulnerability** and describe what you found.

Please include the steps to reproduce it, what you expected and what happened. Only the maintainer sees the report.
You should hear back within 7 days.

**Please don't** test against the live site with real accounts, read or change other people's data, send many
requests to slow the site down, or try to sign in as someone else. Run your own copy instead (see the README). The demo
login (`strangers@gmail.com`, code `000000`) is shared by every visitor and holds only example data.

## Supported versions

Only the latest code on `main` gets fixes. The live site runs from `main`.

## How HatuaCare keeps data safe

- **Sign-in:** a 6-digit code goes by email (or SMS). It works once and expires after 60 seconds. Three wrong codes
  pause sign-in for 15 minutes and email the admin, who can let the person back in or keep them out.
- **Sessions:** a signed, `HttpOnly`, `Secure` cookie that lasts 12 hours. If the admin keeps someone out, their
  session ends at once on every phone.
- **Facilities are kept apart:** each facility that signs up gets its own wards, its own stored rows, its own alert
  state and its own Google Sheet. An owner can invite only people who have no account yet.
- **The Google Sheet:** the app talks to it only through an Apps Script link on `script.google.com`, with a shared
  secret. The script never returns the unblock token.
- **Nothing is saved until a nurse approves it.** The app shows the extracted row first.
- **The demo** can't be reconfigured by visitors.

## If you deploy your own copy

Set these on Netlify or Vercel before you go live:

| Setting | Why |
|---|---|
| `HATUA_SESSION_KEY` | A long random text. Without it, sign-ins end every time the server restarts. |
| `HATUA_ADMIN_EMAIL` | Who decides about people who typed three wrong codes. There is no default. |
| `MAIL_FROM` | The sender address, if you use Brevo or Resend for codes. |
| `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` | Recommended on Netlify as well as Vercel. Redis counts wrong codes in one step, so a burst of guesses sent at once can't get extra tries. |

**Never set `HATUA_DEV_CODES` on a live site.** It shows sign-in codes on screen and is only for local testing.

When you update the app, paste the latest `apps_script/Code.gs` into your sheet's Apps Script and deploy it again, so
the script and the site agree on how blocking works.

## Security reviews

A source review and local testing of the API was done in December 2026. The problems it confirmed are fixed, and
`netlify/tests/security.test.ts` checks each one so they don't come back.
