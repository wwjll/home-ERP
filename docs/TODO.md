# TODO — Deferred work and pending checks

> Items here are intentionally out of v1 scope or not yet decided.
> When an item is picked up, move it into `01-requirements/prd.md`.

## Deferred Data Work

- [ ] Restore tooling and a restore drill.
- [ ] Off-site backups for uploaded files.
- [ ] Feishu and Notion mirrors.

## Features (after v1)

- [ ] **Reports and statistics**: templates (monthly, annual, partner earnings,
  inventory snapshot, `Pending` ageing, unsettled lines), their contents,
  CSV/XLSX export, generation via MCP, ad-hoc AI queries over a reporting view.
- [ ] **Accessory consumption**: when marking processing done, optionally record
  stock used (single or batch). Requires accessory stock to be organized first.
- [ ] **Phone/SMS login** (+86 needs SMS template registration).
- [ ] **Email binding**: users add an email address; sign-in with an email
  one-time code and self-service password recovery. Needs an email sending
  service; check delivery to Gmail and QQ Mail (ADR-0004).
- [ ] **Passkeys** as an optional sign-in, after the final address is fixed.
- [ ] **Email digest** of unread messages.
- [ ] **Multiple accounts per household.**
- [ ] **Barcode scanning** in the PWA (product UPC, carrier tracking number).
  Next version; v1 is manual entry.
- [ ] **In-app AI recognition** in the PWA (vision model API, small cost) for
  partners who do not use Codex (v1: manual entry).

## Checks before or during design

- [ ] **Partner custom columns (CF-03)**: after the owner approves the admin
  column lock, set `partnerColumns = true` in `apps/api/src/order-fields.ts`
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
- [ ] Buy a domain name (optional). Moving from `workers.dev` later means
  every user re-adds the app and signs in again (ADR-0001); good email
  delivery also needs one.
- [ ] Hosting spike and go/no-go (ADR-0001).
- [ ] Google Drive spike (ADR-0001 and ADR-0005).
- [ ] Validate a production password hash configuration on the deployed Worker (ADR-0004).
- [ ] Validate the daily owner-local export and 30-copy retention (ADR-0005).
