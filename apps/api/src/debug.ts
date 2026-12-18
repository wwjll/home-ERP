import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Hono } from 'hono';
import { z } from 'zod';
import { tableFiles } from './table-files.ts';

// DEV-01: the data sets the debug control switches between; both can be saved and reset (DEV-02, DEV-03).
export const dataSources = {
  test: { directory: '.data-test', seed: 'docs/03-data/test' },
  real: { directory: '.data', seed: 'docs/03-data/real' },
} as const;
export type DataSource = keyof typeof dataSources;
export type DebugState = {
  source: DataSource | null; directory: string;
  sources: { key: DataSource; directory: string; seed: string; seeded: boolean; saved: number | null }[];
};
export type DebugControl = {
  state(): DebugState; use(source: DataSource): Promise<DebugState>;
  reset(): Promise<DebugState & { output: string }>; save(): Promise<DebugState & { output: string }>;
};

// DEV-03: Save current data writes this folder's table files; the seed loads them.
export const seedFolder = (source: DataSource) => new URL(`../../../${dataSources[source].seed}/`, import.meta.url);
export const sourceOf = (directory: string) =>
  (Object.keys(dataSources) as DataSource[]).find((key) => resolve(dataSources[key].directory) === directory) ?? null;
export function debugState(directory: string): DebugState {
  return {
    source: sourceOf(directory), directory: relative(process.cwd(), directory) || '.',
    sources: (Object.keys(dataSources) as DataSource[]).map((key) => {
      const times = tableFiles(seedFolder(key)).map((name) => statSync(new URL(name + '.json', seedFolder(key))).mtimeMs);
      return { key, ...dataSources[key], seeded: existsSync(new URL('users.json', seedFolder(key))), saved: times.length ? Math.max(...times) : null };
    }),
  };
}

// DEV-02: the same as `npm run seed -- --reset` with this data set's directory and seed folder.
export function runSeed(source: DataSource) {
  const script = fileURLToPath(new URL('./seed.ts', import.meta.url));
  return new Promise<string>((done, failed) => {
    const child = spawn(process.execPath, ['--env-file-if-exists=.env', script, '--reset'], {
      env: { ...process.env, DATA_DIR: dataSources[source].directory, SEED_SOURCE: source }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('error', failed);
    child.on('close', (code) => {
      const lines = output.split('\n').map((line) => line.trim()).filter((line) => line && !/warning/i.test(line));
      if (code === 0) done(lines.at(-1) ?? 'Seed finished.');
      else failed(new Error(lines.at(-1) ?? 'Seeding failed'));
    });
  });
}

// DEV-01: registered only with DEBUG_PANEL=1, ahead of sign-in, because the panel sits on the sign-in page.
export function debugRoutes(control: DebugControl) {
  const app = new Hono();
  app.get('/debug', (context) => context.json(control.state()));
  app.post('/debug/use', async (context) => {
    const { source } = z.object({ source: z.enum(['test', 'real']) }).parse(await context.req.json());
    return context.json(await control.use(source));
  });
  app.post('/debug/reset', async (context) => context.json(await control.reset()));
  app.post('/debug/save', async (context) => context.json(await control.save()));
  return app;
}
