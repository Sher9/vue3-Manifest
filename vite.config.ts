import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

// MV3 extension build: deterministic (non-hashed) filenames so the
// manifest can reference background / content / panel by stable paths.
export default defineConfig({
  plugins: [vue()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        popup: fileURLToPath(new URL('index.html', import.meta.url)),
        options: fileURLToPath(new URL('options.html', import.meta.url)),
        panel: fileURLToPath(new URL('panel.html', import.meta.url)),
        background: fileURLToPath(new URL('src/background.ts', import.meta.url)),
        content: fileURLToPath(new URL('src/content.ts', import.meta.url)),
      },
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
})
