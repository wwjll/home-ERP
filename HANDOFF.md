# Handoff (2026-12-09)

Local setup notes and remaining questions.

## Environment

- Repo: `/home/wwjll/home-ERP` in WSL `Ubuntu-26.04`; from Windows:
  `\\wsl.localhost\Ubuntu-26.04\home\wwjll\home-ERP`. Git repo on branch
  `main`; the remote `origin` is on GitHub. The commit identity is set in
  this repo's git config.
- Edit with `apply_patch` on the UNC path (one `*** Update File` block per
  file, hunks in file order).
- Short commands: `wsl -d Ubuntu-26.04 -- bash -lc "cd ~/home-ERP && ..."`.
  Anything with quotes: write a script to `\\wsl.localhost\Ubuntu-26.04\tmp\x.sh`
  with LF line endings (`[IO.File]::WriteAllText(path, $s.Replace("`r`n","`n"))`)
  and run `wsl -d Ubuntu-26.04 -- bash -l /tmp/x.sh`.
- Keep the only working database at `.data/home-erp.sqlite` (ADR-0014).
  The old debug panel, temporary reset helpers and seed commands are retired.
  Do not restart the running service or run a second server on its database.
- Run the API with `npm start` and the client with `npm run dev:fe` in a
  second terminal. Open `http://localhost:5174/online/` or use the redirect
  from `http://localhost:3000/`. Only the online workspaces are active.
- Migrations: `npm run db:generate -- --name X`, then review the SQL by
  hand. Use isolated, temporary databases for write tests.
- For browser tests use a separate API port, SMTP disabled and a matching
  Vite proxy. See `docs/tech/development.md`. The client imports Tabulator
  and Mapbox from npm.

## Rules (from AGENTS.md)

- Docs are English and are updated before code (`docs/business/prd.md` and
  the requirement files it lists, with their Design sections). Use glossary
  terms.
- Screen, navigation or lifecycle changes: update the requirement rows and
  the Design sections (`docs/ui/style.md` for screens; the prototype was
  deleted 2026-12-21).
- Reply to the user in Chinese, concisely. Do not stop after a progress
  sentence: keep calling tools until the task is done, then summarize.

## Still open with the user

- Which commercial warehouse batches A and B went to.
