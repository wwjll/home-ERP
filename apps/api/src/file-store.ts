import { createReadStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { fail } from './errors.ts';

type StoredObject = { stream: ReadableStream<Uint8Array> };
export type FileStore = {
  put: (id: string, bytes: Uint8Array<ArrayBuffer>, mime: string) => Promise<string>;
  get: (key: string) => Promise<StoredObject | null>;
  delete: (key: string) => Promise<void>;
};

function missing(error: unknown) {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function localStore(directory: string): FileStore {
  const filePath = (key: string) => {
    if (!/^[0-9a-f-]{36}$/.test(key)) fail(500, 'Invalid attachment storage key');
    return join(directory, key);
  };
  return {
    async put(id, bytes) {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(filePath(id), bytes, { flag: 'wx', mode: 0o600 });
      return id;
    },
    async get(key) {
      const path = filePath(key);
      try {
        await stat(path);
        return { stream: Readable.toWeb(createReadStream(path)) as ReadableStream<Uint8Array> };
      } catch (error) {
        if (missing(error)) return null;
        throw error;
      }
    },
    async delete(key) {
      try {
        await unlink(filePath(key));
      } catch (error) {
        if (!missing(error)) throw error;
      }
    },
  };
}

type DriveConfig = { clientId: string; clientSecret: string; refreshToken: string; folder: string };
function driveStore(config: DriveConfig): FileStore {
  let cached: { token: string; expires: number } | undefined;
  let refresh: Promise<string> | undefined;

  async function getToken() {
    if (cached && cached.expires > Date.now()) return cached.token;
    if (refresh) return refresh;
    refresh = (async () => {
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', signal: AbortSignal.timeout(15000),
        body: new URLSearchParams({
          client_id: config.clientId, client_secret: config.clientSecret,
          refresh_token: config.refreshToken, grant_type: 'refresh_token',
        }),
      });
      if (!response.ok) fail(502, 'Google Drive authorization failed');
      const payload = await response.json() as { access_token?: string; expires_in?: number };
      if (!payload.access_token) fail(502, 'Google Drive did not return an access token');
      cached = { token: payload.access_token, expires: Date.now() + Math.max(0, (payload.expires_in ?? 60) - 30) * 1000 };
      return cached.token;
    })();
    try {
      return await refresh;
    } finally {
      refresh = undefined;
    }
  }

  async function request(url: string, options?: RequestInit) {
    const headers = new Headers(options?.headers);
    headers.set('Authorization', 'Bearer ' + await getToken());
    const response = await fetch(url, { ...options, headers, signal: AbortSignal.timeout(60000) });
    if (response.status === 401) cached = undefined;
    return response;
  }

  const resource = (key: string) => 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(key);
  return {
    async put(id, bytes, mime) {
      const session = await request('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(bytes.byteLength) },
        body: JSON.stringify({ name: id, mimeType: mime, parents: [config.folder] }),
      });
      const location = session.headers.get('Location');
      if (!session.ok || !location || !URL.canParse(location)) fail(502, 'Google Drive could not start the upload');
      const upload = new URL(location);
      if (upload.origin !== 'https://www.googleapis.com') fail(502, 'Google Drive returned an unexpected upload URL');
      const response = await request(upload.href, { method: 'PUT', headers: { 'Content-Type': mime }, body: bytes });
      if (!response.ok) fail(502, 'Google Drive could not store the file');
      const result = await response.json() as { id?: string };
      if (!result.id) fail(502, 'Google Drive returned an invalid file identifier');
      return result.id;
    },
    async get(key) {
      const response = await request(resource(key) + '?alt=media');
      if (response.status === 404) return null;
      if (!response.ok || !response.body) fail(502, 'Google Drive could not read the file');
      return { stream: response.body };
    },
    async delete(key) {
      const response = await request(resource(key), { method: 'DELETE' });
      if (!response.ok && response.status !== 404) fail(502, 'Google Drive could not delete the file');
    },
  };
}

export function configureFileStore(directory: string): FileStore {
  const selected = process.env.FILE_STORE || 'local';
  if (selected !== 'local' && selected !== 'gdrive') throw new Error('FILE_STORE must be local or gdrive');
  const { GDRIVE_CLIENT_ID: clientId, GDRIVE_CLIENT_SECRET: clientSecret, GDRIVE_REFRESH_TOKEN: refreshToken, GDRIVE_FOLDER_ID: folder } = process.env;
  const stores = {
    local: localStore(join(directory, 'attachments')),
    gdrive: clientId && clientSecret && refreshToken && folder ? driveStore({ clientId, clientSecret, refreshToken, folder }) : undefined,
  };
  const selectedStore = stores[selected];
  if (!selectedStore) throw new Error('Configure the four GDRIVE_* settings before selecting gdrive');
  function locate(tag: string) {
    const separator = tag.indexOf(':');
    const backend = tag.slice(0, separator);
    const store = backend === 'local' || backend === 'gdrive' ? stores[backend] : undefined;
    if (separator <= 0 || !store) fail(503, 'Attachment storage is unavailable');
    return { store, key: tag.slice(separator + 1) };
  }
  return {
    async put(id, bytes, mime) {
      return selected + ':' + await selectedStore.put(id, bytes, mime);
    },
    get(tag) {
      const { store, key } = locate(tag);
      return store.get(key);
    },
    delete(tag) {
      const { store, key } = locate(tag);
      return store.delete(key);
    },
  };
}
