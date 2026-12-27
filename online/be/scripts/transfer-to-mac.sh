#!/usr/bin/env bash
# First transfer only. Run from the WSL checkout with writes paused.
set -euo pipefail
umask 077

if [[ $# != 1 || ! $1 =~ ^[a-zA-Z0-9_][a-zA-Z0-9._-]*@[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]]; then
  echo "Usage: bash $0 user@mac-host" >&2
  exit 2
fi

stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir -p "$stage/.data" "$stage/.file/attachments/real"
install -m 600 .env "$stage/.env"

node --input-type=module - "$stage" <<'NODE'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { parseEnv } from 'node:util'

const stage = process.argv[2]
const env = parseEnv(readFileSync(resolve(stage, '.env'), 'utf8'))
if (resolve(env.DATA_DIR || '.data') !== resolve('.data') || env.DATA_DIR?.startsWith('/')) {
  throw new Error('Expected a portable DATA_DIR=.data in .env')
}
const target = resolve(stage, '.data/home-erp.sqlite')
const source = new DatabaseSync('.data/home-erp.sqlite', { readOnly: true })
try {
  await backup(source, target)
} finally {
  source.close()
}
const snapshot = new DatabaseSync(target, { readOnly: true })
try {
  if (snapshot.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') {
    throw new Error('SQLite integrity check failed')
  }
} finally {
  snapshot.close()
}
NODE

if [[ -d .file/attachments/real ]]; then
  cp -R .file/attachments/real/. "$stage/.file/attachments/real/"
fi
cd "$stage"
if [[ -n $(find .file ! -type d ! -type f -print -quit) ]]; then
  echo "Unexpected link or special file in private attachments" >&2
  exit 1
fi
find .env .data/home-erp.sqlite .file -type f -exec sha256sum {} + > SHA256SUMS

# Only publish verified files into an unused checkout. Keep partial transfers private.
receive=$(cat <<'REMOTE'
set -eu
umask 077
cd "$HOME/home-ERP"
test -f online/be/src/index.ts || { echo "Expected a Home-ERP checkout" >&2; exit 1; }
for item in .env .data .file; do
  if [ -e "$item" ] || [ -L "$item" ]; then
    echo "Transfer cancelled: $item already exists in ~/home-ERP" >&2
    exit 1
  fi
done
stage=$(mktemp -d "$PWD/.data-import.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
tar -xzf - -C "$stage"
(cd "$stage" && shasum -a 256 -c SHA256SUMS >/dev/null)
chmod -R go-rwx "$stage"
for item in .env .file .data; do
  mv -n "$stage/$item" "$item"
  test ! -e "$stage/$item"
done
echo "Verified and installed private files in ~/home-ERP. No services were started."
REMOTE
)
tar -czf - .env .data/home-erp.sqlite .file SHA256SUMS | ssh -T "$1" "$receive"
