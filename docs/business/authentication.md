# Authentication

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| AUTH-01 | Log in with username + password. Browser and iCloud Keychain password managers can save and fill them. | Must | Stated | Implemented |
| AUTH-02 | Accounts are created by admins only. The admin sets the alias, username and an initial password and passes the password to the user privately (e.g. WeChat). | Must | Stated | Implemented |
| AUTH-03 | Codex connects on behalf of a user via OAuth and inherits that user's permissions. | Must | Agreed | Planned |
| AUTH-04 | A user can be logged in on several devices at once (phone, computer). Each device session can be listed and revoked separately. | Must | Stated (multi-device) | Implemented |
| AUTH-05 | Deactivating a user revokes all web sessions and AI access immediately. | Must | Agreed | Implemented |
| AUTH-06 | The backend stores salted password hashes and verifies passwords server-side. Passwords and hashes never appear in API or MCP responses, audit logs or user-facing exports. Restricted database backups contain hashes. | Must | Stated | Implemented |
| AUTH-07 | Users change their own password (current password required, at least 8 characters; a button suggests a random password; a hint warns not to reuse passwords). Admins set a new password for users who forgot theirs. Either change signs the user out on all other devices. Local test databases only may set `RELAXED_PASSWORDS=1`, which accepts passwords of any length and usernames of 2 characters, so the test data can use simple sign-ins; production never sets it. | Must | Proposed; test rule stated | Implemented |
| AUTH-08 | After 5 failed sign-ins for a username, sign-in for it is blocked for 15 minutes. | Should | Proposed | Implemented |
| AUTH-09 | The username is unique (case-insensitive) and fixed. The alias is the display name shown to others; it is unique and can be changed by the user and by admins. The audit log stores user IDs and shows the current alias. | Must | Stated | Implemented |
| AUTH-10 | The super admin account is created at deployment by a command the owner runs (`npm run owner`). The web app has no sign-up or first-run setup page. | Must | Proposed | Implemented |
| AUTH-11 | **Sign-in email.** In My account a user adds one sign-in email, confirming with the current password. A verification link is sent to that address and the email is bound only after the link is opened and confirmed; the page may open in any browser (Safari is fine) and needs no sign-in. A link is valid for 24 hours, works once, and a newer link replaces the older one. An email belongs to at most one account (case-insensitive). Without a bound email an account signs in with its password only. | Must | Stated (ADR-0011) | Implemented |
| AUTH-12 | **Changing the email** uses the same verification link. The old email stays bound until the new one is confirmed; after the change the old address receives a notice. | Must | Stated | Implemented |
| AUTH-13 | **Email code sign-in.** The sign-in page has two tabs, password and email code; the user picks one each time. The user enters an email or username and receives a 6-digit code: valid 10 minutes, at most 5 tries, a new code after 60 seconds. The page shows the same message whether or not the account exists or has an email. Wrong codes count toward the AUTH-08 lock. | Must | Stated | Implemented |
| AUTH-14 | **Forgot password.** From the sign-in page a user with a bound email gets a code, sets a new password (AUTH-07 rules) and is signed in; all other devices are signed out. | Must | Stated | Implemented |
| AUTH-15 | Admins who may edit an account can remove its email, for a lost mailbox, but cannot add or change it. Binding, changing and removing an email, code sign-in and password reset by email are audited with the email address; codes and link tokens are stored only as hashes and never logged. | Must | Stated | Implemented |

Email binding: AUTH-11 to AUTH-15, ADR-0011.
Passkeys and phone/SMS login: deferred (`TODO.md`).
