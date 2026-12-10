# Handoff (2026-12-09)

Local setup notes and remaining questions.

## Environment

- Repo: `/home/wwjll/home-ERP` in WSL `Ubuntu-26.04`; from Windows:
  `\\wsl.localhost\Ubuntu-26.04\home\wwjll\home-ERP`. Git repo on branch
  `main` with no remote. No global git identity is set, so commit with
  `git -c user.name=... -c user.email=... commit`.
- Edit with `apply_patch` on the UNC path (one `*** Update File` block per
  file, hunks in file order).
- Short commands: `wsl -d Ubuntu-26.04 -- bash -lc "cd ~/home-ERP && ..."`.
  Anything with quotes: write a script to `\\wsl.localhost\Ubuntu-26.04\tmp\x.sh`
  with LF line endings (`[IO.File]::WriteAllText(path, $s.Replace("`r`n","`n"))`)
  and run `wsl -d Ubuntu-26.04 -- bash -l /tmp/x.sh`.
- Helpers in WSL `/tmp`: `reseed3000.sh` (`npm run check`, then
  `npm run seed -- --reset` into `.data-test`, then restart the server on
  :3000), `restart3000.sh` (restart only). If `/tmp` was cleared, rebuild them
  from `package.json` scripts.
- Migrations: `npm run db:generate -- --name X`, then review the SQL by hand
  (table rebuilds can copy columns that don't exist yet).
- `.env`: `DATA_DIR=.data-test`, `RELAXED_PASSWORDS=1` (test-only short
  passwords).
- Logins: `admin`/`admin` (super admin), `zp`/`zp001` (admin),
  `mike.w`/`123456` (partner, 3 home warehouses).
- UI tests use jsdom in
  `C:\Users\jjial\AppData\Local\Temp\claude\s\642037509902\scratchpad\domtest`
  (`test2.mjs` is the latest example: logs in as admin, acts as mike.w, drives
  `apps/web/public/app.js`). Run it from WSL with `node test2.mjs`. Forms for
  mike.w need a warehouse selected first.
- The database grid (Tabulator, ADR-0007) needs two jsdom shims: a Node
  module resolve hook that maps `/vendor/tabulator/` to
  `node_modules/tabulator-tables/dist/`, and `offsetWidth`/`offsetHeight`
  getters on `HTMLElement.prototype`, because Tabulator only renders rows
  into elements that have a size. Example: `/tmp/home-erp-grid/grid.mjs`.
- Real-browser checks: the Codex in-app browser can open
  `http://localhost:3000` through computer use.

## Rules (from AGENTS.md)

- Docs are English and are updated before code (`docs/01-requirements/prd.md`,
  `docs/02-design/*`). Use glossary terms.
- Screen, navigation or lifecycle changes: update
  `prototypes/ui-v01/js/machines.js`, then run
  `node prototypes/ui-v01/tools/gen-interaction-map.js`.
- Reply to the user in Chinese, concisely. Do not stop after a progress
  sentence: keep calling tools until the task is done, then summarize.

## Still open with the user

- Receipt tracking number (RCV-02) is not stored.
- Which commercial warehouse batches A and B went to.
