# Open Questions

> Resolve each question, record the answer, then update `prd.md`.
> Deferred features and checks live in `../TODO.md`.

## Open

- (Q1 on dual-role self-approval was closed on 2026-12-08: admins no longer own warehouses; see R35.)

## Design topics

- **Admin overview**: graphical dashboard of all partners' inventory and to-dos; concepts in `../02-design/ui.md`, to be chosen with the owner.

## Resolved

| # | Question | Answer |
|---|---|---|
| R1 | Admin location and count | China and Canada; 2–3 admins. |
| R2 | Partner location | Both US and Canada. |
| R3 | Currencies | CNY (most common), USD, CAD, possibly crypto. Recording only. |
| R4 | AI tools | Codex only for now. |
| R5 | Serial numbers | Optional; usually not recorded. |
| R6 | Unit vs quantity tracking | Both, flexible. |
| R7 | Processing steps | Inspect device condition, replace accessories, replace labels, package. "Transfer" is handled by outbound orders. |
| R8 | Task assignment | Always by an admin to one specific partner. |
| R9 | Task rewards | Optional on every task. |
| R10 | Return channels | Multi-channel; optional field; daily returns are not announced. |
| R11 | Accounts per household | One for now. |
| R12 | UI languages | English and Simplified Chinese. |
| R13 | Product cost visibility | Not a v1 field; custom field visibility covers it. |
| R14 | Status model | Physical and settlement status are separate. |
| R15 | Phone login | Deferred. |
| R17 | Partner custom fields | Own-warehouse scope; admins can globalize and lock fields; locked fields can be empty but not deleted. |
| R18 | Reports and statistics | Deferred. |
| R19 | Data copy | Superseded by R45 and R48. |
| R20 | Mobile | Installable PWA. |
| R21 | Photos | AI recognition photos are transient. Evidence photos follow R46. |
| R22 | Backup v1 | Superseded by R48. |
| R23 | Hosting fallback | Cheap personal VPS. |
| R24 | Who marks processing done | The partner; no approval. |
| R25 | "Transfer" | Sending goods elsewhere (not within the house), via an outbound order with boxes and contents; stock deducts on completion. |
| R26 | Accessories used in processing | Deferred; later optional recording of consumed stock (single or batch). |
| R27 | Per-piece fee | Whatever the admin sets on the task. |
| R28 | Who initiates outbound | Usually the partner, after an admin task or verbal agreement; can be generated from a task. |
| R29 | Transfer receipts | Processed like other receipts, then become available stock. |
| R30 | Settlement period | No fixed period; on demand. |
| R31 | Domain | None yet; can be bought any time. |
| R32 | External accounts | Superseded by R45. |
| R33 | Link processed items to tasks | Yes. Linked items become `Settled` with the task; allocated stock is on hand but not available (INV-06). |
| R34 | Outbound completion | An admin confirms; stock is deducted then. |
| R35 | Dual role | Superseded 2026-12-08: admins never own a home warehouse; they act as a partner instead (PTN-03). |
| R36 | Codex on mobile | Not important; partners without Codex use the PWA. |
| R37 | Offline | Online first; if saving fails, keep it on the device, remind repeatedly, offer a "Sync now" button. |
| R38 | Barcode scanning | Deferred to the next version; v1 is manual entry. |
| R39 | Box contents and sizes | Vary from box to box; box sizes are not standardized. |
| R40 | Visual style | Rounded, clean, consumer-app feel; not the typical Chinese enterprise look. |
| R41 | Dark mode | Yes: follow system or choose manually. |
| R42 | Access from mainland China | Users in China use a VPN; direct access without one is not required. |
| R43 | Sign-in method (v1) | Username + password verified against a salted backend hash. Admins create accounts and reset passwords. Email binding follows later (ADR-0004). |
| R44 | Web address (v1) | Cloudflare's `workers.dev` address; a domain can be added later. Updated 2026-12-17: a forwarding Worker on `workers.dev` in front of a Cloudflare Tunnel to the self-hosted server (ADR-0001). |
| R45 | External services | Reference documents use external links. Attachments use local disk (ADR-0005); updated 2026-12-17: also on the self-hosted server, no R2. |
| R46 | File scope | Outbound orders, tasks and requests. Super admins, admins and the task assignee or request submitter can see task or request files. |
| R47 | Cleanup | Choose 90, 180 or 360 days. Labels default to 90 days and evidence to 360. The hourly job handles up to 10 files. Admins manage individual expiry and deletion. |
| R48 | Backup | Local SQLite snapshots in `.file/db_cp/` (updated 2026-12-17: D1 Time Travel dropped with self-hosting, ADR-0001). Restore tooling, a restore drill and off-site copies are deferred. |
| R49 | Prototype navigation | Device (desktop / mobile) is the first level and role (admin / partner) the second. The System Flow Overview is an admin entry. No side-by-side view. |
