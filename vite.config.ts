import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { ingest } from './shared/ingestion'
import rows from './data/service-usage.json'

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __SNAPSHOT__: JSON.stringify(mode === 'demo' ? ingest(rows) : null) },
  build: {
    outDir: mode === 'demo' ? '.preview/site' : 'dist',
    rollupOptions: { output: { manualChunks: { charts: ['recharts'] } } },
  },
  plugins: [react(), tailwind()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
}))
