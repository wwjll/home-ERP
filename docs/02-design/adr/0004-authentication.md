# ADR-0004: Authentication

- Status: **Accepted**
- Date: 2026-12-02
- Updated: 2026-12-03 (backend password hashing)
- Updated: 2026-12-17 (self-hosted on Node, ADR-0001: no Worker CPU check;
  Codex OAuth deferred with MCP)

## Context

- Fewer than 10 users at the start, at most ~50 (NFR-03). All accounts are
  created by admins (AUTH-02).
- Users in mainland China use a VPN (NFR-01), so Google and `workers.dev`
  are reachable, but nobody wants to depend on them for sign-in.
- The app is reached on a free `*.workers.dev` address without a domain
  (ADR-0001). Sending email reliably to Gmail and QQ Mail needs either a
  verified sending domain or a mailbox account used as a relay.
- The PWA is installed on iPhone home screens. Sign-in flows that leave the
  app (OAuth redirects, links in emails) may finish in Safari instead of the
  installed app.
- Codex connects through OAuth on behalf of a user (AUTH-03), so it needs a
  sign-in page of our own. MCP, and with it this OAuth flow, is deferred
  until the frontend migration is done (`docs/04-migration/02-proposal.md`).
- The owner wants the simplest workable sign-in for v1.

## Decision

1. **Sign-in**: username + password (AUTH-01). The form uses the standard
   `autocomplete` values (`username`, `current-password`, `new-password`), so
   browser and iCloud Keychain password managers save and fill the password.
2. **Accounts**: an admin creates the account with an alias, a username and
   an initial password, and passes the password to the user privately, e.g.
   through WeChat (AUTH-02). Usernames are unique
   (case-insensitive) and fixed; the alias is the display name (AUTH-09).
3. **Password storage**: hash passwords on the backend with a password-specific
   KDF and a unique random salt for every password. Store only the encoded hash
   with its algorithm, version and cost parameters. Apply the same rules when
   provisioning the first admin, creating accounts and changing or resetting passwords.
   Passwords and hashes stay out of API responses, MCP, audit logs and user-facing
   exports. Full SQL backups contain hashes and must be owner-readable only.
   Offer a generated password and discourage password reuse (AUTH-07).
4. **Changes and recovery**: users change their own password; an admin sets a
   new one when a user forgets it. Either change signs the user out on all
   other devices (AUTH-07). There is no self-service recovery in v1.
5. **Brute force**: 5 failed sign-ins for a username block it for
   15 minutes (AUTH-08).
6. **Sessions**: each device gets a random session token in an `HttpOnly`,
   `Secure`, `SameSite=Lax` cookie; the server keeps one session row per
   device, so sessions can be listed and revoked (AUTH-04, AUTH-05).
7. **Codex**: the OAuth authorization page uses the same username and
   password sign-in (AUTH-03). Deferred with MCP.
8. **First admin**: created when the system is deployed, by a one-off command
   the owner runs. The script prompts for the credentials, hashes the password
   before creating the row and avoids putting the password in shell arguments. The web app
   has no sign-up or first-run setup page, so nobody can claim the first
   admin account by opening the URL first. Further admins are created by an
   existing admin.

## Options considered

- **Email one-time code**: no passwords to manage, but needs an email sending
  service and either a domain or a relay mailbox, plus a delivery check for QQ
  Mail. Deferred; it will be added as "email binding" (`docs/TODO.md`).
- **Email link**: on iPhone the link opens in Safari, not in the installed
  PWA, so the session ends up in the wrong place. Rejected.
- **Sign in with Google**: no passwords, but needs a Google account for every
  user and an OAuth redirect out of the installed PWA. Rejected.
- **Passkeys**: strongest and cheap to verify, but bound to the address, so
  all passkeys would be lost when moving from `workers.dev` to a custom
  domain. Deferred.
## Consequences and risks

- No sending service, domain or email delivery checks are needed for v1.
- Forgotten passwords need an admin.
- Adding email later (one-time codes and self-service recovery) does not
  change existing accounts; users add an email address to their account.
- Update 2026-12-16: email binding, code sign-in and password recovery were
  added (AUTH-11 to AUTH-15, ADR-0011). Password sign-in is unchanged.
