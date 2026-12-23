# ADR-0011: Email Binding, Code Sign-in and Sending

- Status: **Accepted**
- Date: 2026-12-16
- Updated: 2026-12-17 (deployed address and SMTP port, ADR-0001)

## Context

ADR-0004 deferred email sign-in until there was a way to send email. The
owner now wants a sign-in email per account (AUTH-11, AUTH-12), sign-in with
an email code as an alternative to the password (AUTH-13) and self-service
password recovery (AUTH-14). There is no domain yet, so a verified sending
domain is not available.

## Decision

- **Sending**: SMTP through a dedicated Gmail account with an app password
  (Google requires 2-Step Verification for app passwords), using
  `nodemailer`. Settings come from `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS`, `MAIL_FROM` and `APP_URL` (the base of verification links;
  without it the request's origin is used). A dedicated account keeps the
  owner's own mailbox out of reach if the app password leaks. Gmail allows
  about 500 messages a day, far above our needs. Delivery to Gmail and QQ Mail
  is checked once the account is set up.
- On the deployed server `APP_URL` is the fixed `workers.dev` address
  (ADR-0001). Behind the forwarding Worker the request's origin may not be
  the public address, so `APP_URL` must be set there. Check at deployment
  that outbound port 587 is open.
- Without SMTP settings the email features are off: the sign-in page shows
  no code tab and My account says sending is not configured. Local test
  setups may set `MAIL_LOG=1`, which writes messages to the server log
  instead of sending them. Never set it on a shared server.
- **Verification link**: `APP_URL/#confirm-email/<token>`. The token sits in
  the URL fragment, so it never reaches server logs. The page shows the
  address and account and binds only when **Confirm** is pressed, so mail
  scanners that open links cannot bind an address by themselves. It needs no
  sign-in, so opening it in Safari instead of the installed PWA is fine.
  Links last 24 hours, work once, and a new request replaces the old link.
- Adding or changing an email requires the current password, so a stolen
  session alone cannot redirect password recovery to another mailbox.
- **Codes**: 6 random digits, valid 10 minutes, 5 tries, a new code after 60
  seconds. Requesting a code always returns the same answer and sends in the
  background, so neither the reply nor its timing shows whether an account
  or email exists. Wrong codes also count toward the AUTH-08 lock. The same
  code is used to sign in and, with a new password, to reset the password.
- Codes and link tokens are stored only as SHA-256 hashes (tables
  `email_codes` and `email_links`); `users.email` is stored in lower case
  with a unique index.

## Options considered

- **Transactional service (Resend, Postmark)**: better delivery and
  reporting, but needs a verified domain. To revisit when the app gets a
  domain; only the `nodemailer` transport changes.
- **Signing in by clicking a link**: rejected in ADR-0004 because the session
  would end up in Safari, not the installed PWA. Codes avoid that.

## Consequences

- Admins no longer need to reset forgotten passwords for users with an email.
- `nodemailer` needs Node sockets, which the self-hosted server has
  (ADR-0001). If hosting ever moves to Cloudflare Workers, sending must
  switch to an HTTP mail API.
- If the Gmail account is blocked or its app password is revoked, codes stop
  arriving; password sign-in keeps working.
