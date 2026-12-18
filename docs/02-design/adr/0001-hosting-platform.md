# ADR-0001: Hosting platform

- Status: **Accepted** (2026-12-17)
- Date: 2026-11-27
- Updated: 2026-11-28 (one Worker with static assets instead of Pages; see
  ADR-0002 and ADR-0003)
- Updated: 2026-12-02 (users in China use a VPN; start on `workers.dev`
  without a domain; no email sending in v1, see ADR-0004)
- Updated: 2026-12-03 (files and backups)
- Updated: 2026-12-17 (accepted: self-hosted Node + SQLite on the owner's idle
  machine, public address through a Worker and a Cloudflare Tunnel; the
  Workers + D1 spike is dropped)

## Context

- Very cost-sensitive; target $0/month. The owner buys no extra services.
- Users in mainland China and North America; at most ~50 users. Users in
  China use a VPN; direct access from China without one is not required.
- The local application already runs as one Node 24 process with an SQLite
  file, local attachments, scheduled backups and SMTP mail (ADR-0005,
  ADR-0006, ADR-0011). None of these run unchanged on Workers.
- The installed PWA, saved passwords, email links (`APP_URL`) and the Mapbox
  token restriction (ADR-0009) need a fixed HTTPS address.

## Options

### A. Cloudflare free plan (one Worker + D1 + R2 + Cron Triggers)

The original proposal. It needs D1, R2, a Cron replacement for the backup
timer and an HTTP mail API instead of SMTP, plus a spike to prove the
free-plan limits. Kept as a later option; ADR-0002 keeps the code portable.

### B. Rented VPS outside mainland China

Node + SQLite on a $3–10/month server. Same software as C, but a monthly cost.

### C. Self-hosted on the owner's idle machine (chosen)

Node + SQLite on a machine the owner already has, reached from the internet
through Cloudflare without opening ports.

## Decision

Choose **C**. The production setup is the same software as local
development (ADR-0006):

- One Node 24 process serves the web app, `/api/*` and later `/mcp`. It
  listens on loopback only and runs the real data set (`.data`,
  `.file/attachments/real/`) with `DEBUG_PANEL` off.
- `cloudflared` on the machine keeps an outbound Cloudflare Tunnel to
  `http://localhost:3000`. No router port is opened and no reverse proxy
  such as Caddy is installed.
- **Fixed address without a domain.** A small Worker on
  `home-erp.<account>.workers.dev` forwards every request through a
  [Workers VPC](https://developers.cloudflare.com/workers-vpc/configuration/tunnel/)
  service binding to the tunnel. The tunnel needs no public hostname, so no
  domain is bought. The Worker only forwards: it holds no business logic and
  uses no D1, R2 or KV.
- A custom domain stays optional. With one, the tunnel can get a public
  hostname and the Worker can be removed.
- Cut-over copies `.data/` and `.file/attachments/real/` to the machine. From
  then on that machine holds the only real data.
- Deployment timing is not fixed and does not depend on the frontend
  migration (`docs/04-migration/02-proposal.md`).

## Consequences and risks

- Uptime depends on the machine, its power and its internet connection.
  Off-site backup copies are still open (`docs/TODO.md`).
- Workers VPC was in beta in 2026. Before deployment, confirm its status,
  free-plan limits and pricing. Fallbacks: a cheap domain with a tunnel
  public hostname, or option B.
- Every request, static files included, passes through the Worker and counts
  toward the free plan's 100,000 requests a day. Forwarding uses almost no
  CPU, so the 10 ms CPU limit does not matter. If the quota gets tight, the
  Worker can serve the static build itself.
- The server sees the Worker, not the browser. Read the client IP for the
  AUTH-08 lock and the audit log from `CF-Connecting-IP`. Forward `Host`,
  cookies and `Set-Cookie` unchanged so sessions keep working.
- Request bodies are limited to 100 MB on the free plan, well above the
  10 MB attachment limit (ADR-0005).
- `workers.dev` is blocked in mainland China, so users there need a VPN, as
  before.
- The installed PWA, saved passwords and sessions are tied to the address.
  Moving to a custom domain later means every user re-adds the app and
  signs in again.
- SMTP mail (ADR-0011) runs on the machine. Check at deployment that the
  internet provider allows outbound port 587.
