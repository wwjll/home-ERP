import { createReadStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { sourceOf } from './debug.ts';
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

// Standard data sets keep private files outside both SQLite directories.
export function configureFileStore(directory: string): FileStore {
  const source = sourceOf(resolve(directory));
  const folder = source ? resolve('.file', 'attachments', source) : join(directory, 'attachments');
  const filePath = (key: string) => {
    if (!/^local:[0-9a-f-]{36}$/.test(key)) fail(500, 'Invalid attachment storage key');
    return join(folder, key.slice('local:'.length));
  };
  return {
    async put(id, bytes) {
      const key = 'local:' + id;
      await mkdir(folder, { recursive: true, mode: 0o700 });
      await writeFile(filePath(key), bytes, { flag: 'wx', mode: 0o600 });
      return key;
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
