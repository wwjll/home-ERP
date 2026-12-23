import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './online/be/src/schema.ts',
  out: './online/be/drizzle',
  dialect: 'sqlite',
});
