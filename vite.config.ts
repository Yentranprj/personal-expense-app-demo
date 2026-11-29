import { defineConfig, configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

const isMock = process.env.VITE_MOCK_DATA === 'true'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      // Public demo touches no Supabase: drop the preconnect hint (index.html) from the mock build only.
      name: 'drop-supabase-preconnect-in-demo',
      transformIndexHtml: {
        order: 'pre',
        handler: html => (isMock ? html.replace(/[ \t]*<link rel="preconnect" href="%VITE_SUPABASE_URL%"[^>]*>\n?/, '') : html),
      },
    },
  ],
  resolve: {
    alias: {
      // ORDER IS LOAD-BEARING (17-RESEARCH.md Pitfall 1): Vite applies alias entries in
      // declared order and uses the first match. These two specific entries MUST stay
      // above the broad '@' entry, or '@/queries/dashboard' resolves through '@' to the
      // real file and the whole mock swap silently does nothing.
      '@/queries': path.resolve(__dirname, isMock ? './src/queries/mock' : './src/queries'),
      '@/App': path.resolve(__dirname, isMock ? './src/AppMock.tsx' : './src/App.tsx'),
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    // Playwright specs live in e2e/ and run via `npx playwright test`; vitest must not collect them.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
          ui: ['@radix-ui/react-dialog', '@radix-ui/react-tooltip'],
        },
      },
    },
  },
})
