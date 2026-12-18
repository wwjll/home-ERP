# TODO — Deferred work and pending checks

> Items here are intentionally out of v1 scope or not yet decided.
> When an item is picked up, move it into `01-requirements/prd.md`.

## Deferred Data Work

- [ ] Restore tooling and a restore drill.
- [ ] **Off-site backups** (to discuss): the deployed machine holds the only
  real database, its snapshots and the attachments (ADR-0001, ADR-0005). Choose
  where copies of snapshots and `.file/attachments/real/` go and how often.
  Recommended before partners use the deployed system. Candidates: another
  machine or drive the owner has, or Cloudflare R2's free 10 GB (not yet
  approved: no extra services for now).
- [ ] Feishu and Notion mirrors.

## Features (after v1)

- [ ] **Reports and statistics**: templates (monthly, annual, partner earnings,
  inventory snapshot, `Pending` ageing, unsettled lines), their contents,
  CSV/XLSX export, generation via MCP, ad-hoc AI queries over a reporting view.
- [ ] **Accessory consumption**: when marking processing done, optionally record
  stock used (single or batch). Requires accessory stock to be organized first.
- [ ] **Phone/SMS login** (+86 needs SMS template registration).
- [x] **Email binding**: users add an email address; sign-in with an email
  one-time code and self-service password recovery (done 2026-12-16,
  ADR-0011).
- [ ] **Email delivery check**: once the Gmail sending account is set up,
  send a code and a link to Gmail and QQ Mail and confirm they arrive outside
  spam (ADR-0011).
- [ ] **Passkeys** as an optional sign-in, after the final address is fixed.
- [ ] **Email digest** of unread messages.
- [ ] **Multiple accounts per household.**
- [ ] **Barcode scanning** in the PWA (product UPC, carrier tracking number).
  Next version; v1 is manual entry.
- [ ] **In-app AI recognition** in the PWA (vision model API, small cost) for
  partners who do not use Codex (v1: manual entry).

## Checks before or during design

- [ ] **Default warehouse on the Overview (INV-09)**: partners set their
  default warehouse from the **Overview** page. The control was removed from
  **Settings → My account** on 2026-12-14 because it does not belong there.
  Until it is added, partners cannot change their default. Already in place:
  the stored value, `PATCH /auth/preferences` and the `default-warehouse`
  form action in `apps/web/public/app.js`, and the inventory preselection.
- [ ] **Partner custom columns (CF-03)**: after the owner approves the admin
  custom columns, set `partnerColumns = true` in `apps/api/src/order-fields.ts`
  and `apps/web/public/views/shared.js` and test with a partner account.
- [ ] **Super admin phases 2–4** (`02-design/super-admin.md`): record
  overrides, stock corrections, settlement edits (phase 5, acting as a
  partner, is done). Owner still to decide: void only, or also hard delete
  of mistaken records.
- [ ] **Localized API errors**: API error messages are English only, so the
  Chinese UI can show English errors. Return error codes and translate them in
  the browser.
- [ ] **System Flow Overview (paused)**: keep the existing admin entry and
  read-only visualization. Defer new visualization features, coverage
  instrumentation and live monitoring. Continue updating
  `02-design/interaction-map.md` from `prototypes/ui-v01/js/machines.js` when
  business states, permissions or screen flows change.
- [ ] **Visual direction**: explore 2–3 visual directions for the key screens
  (partner Home, admin Overview) with a design tool such as Superdesign,
  starting from the v0.2 prototype. Needs owner approval first (uploads
  fake-data UI to an external service and uses paid credits).
- [ ] **Floating "Act as a partner" button**: now a plain round icon button
  (`actFloat` in `apps/web/public/views/shell.js`, `.act-float` in
  `app.css`). Polish later: final icon and size, hover label or expand
  animation, how the acting state stands out, position on phones and
  overlap with the toast and table content.
- [ ] Buy a domain name (optional; only if really needed). The forwarding
  Worker gives a fixed `workers.dev` address without one. Moving from
  `workers.dev` later means every user re-adds the app and signs in again
  (ADR-0001); good email delivery also needs a domain.
- [ ] **Self-hosted deployment (timing not fixed, ADR-0001)**:
  - Confirm the Workers VPC status, free-plan limits and pricing.
  - Install `cloudflared` with a tunnel to `localhost:3000` (no public
    hostname) and the forwarding Worker with a VPC service binding.
  - Read the client IP from `CF-Connecting-IP` (AUTH-08 lock, audit) and
    check that `Host`, cookies and `Set-Cookie` pass through.
  - Set `APP_URL` to the `workers.dev` address and test outbound SMTP port
    587 (ADR-0011). Add the address to the Mapbox token (ADR-0009).
  - Run the real data set only, with `DEBUG_PANEL` off. Copy `.data/` and
    `.file/attachments/real/`; from then on that machine holds the only real
    data.
  - Run the file checks in ADR-0005 and a restore rehearsal (BKP-03).
