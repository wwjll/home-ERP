import { defineConfig, loadEnv } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '../..')
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = process.env.VITE_API_TARGET || env.VITE_API_TARGET || 'http://127.0.0.1:3000'
  return { base: '/online/', envPrefix: ['VITE_', 'MAPBOX_'], plugins: [react()], server: { host: '127.0.0.1', fs: { allow: [here, path.join(repoRoot, 'node_modules')] }, port: Number(env.VITE_PORT || 5173), proxy: { '/api': { target, changeOrigin: false, secure: false } } }, build: { sourcemap: true, outDir: path.join(repoRoot, 'dist/fe'), emptyOutDir: true } }
})
