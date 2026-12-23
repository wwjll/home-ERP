import { z } from 'zod';
import type { Database } from './database.ts';
import { settings } from './schema.ts';

// FILE-02, BKP-02, BKP-04: caps in MB (0 = no limit) and the backup frequency in days (0 = on change).
export const storageInput = z.object({
  fileCapMb: z.literal([500, 1024, 2048, 5120, 0]),
  backupCapMb: z.literal([100, 500, 1024, 0]),
  backupEvery: z.literal([0, 1, 7]),
});
export type StorageSettings = z.infer<typeof storageInput>;
export const storageDefaults: StorageSettings = { fileCapMb: 1024, backupCapMb: 500, backupEvery: 1 };
const keys = Object.keys(storageDefaults) as (keyof StorageSettings)[];

export const capBytes = (mb: number) => mb ? mb * 1024 * 1024 : Infinity;

export async function readStorageSettings(db: Database): Promise<StorageSettings> {
  const result: Record<string, number> = { ...storageDefaults };
  for (const row of await db.select().from(settings)) {
    const key = keys.find((name) => name === row.key);
    if (key && storageInput.shape[key].safeParse(row.value).success) result[key] = row.value;
  }
  return result as StorageSettings;
}

export const saveStorageSettings = (db: Database, input: StorageSettings) => keys.map((key) =>
  db.insert(settings).values({ key, value: input[key] }).onConflictDoUpdate({ target: settings.key, set: { value: input[key] } }));
