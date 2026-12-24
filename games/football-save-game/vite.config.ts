import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    allowedHosts: ['.ngrok-free.app', '.ngrok.io'],
  },
  define: {
    APP_VERSION: JSON.stringify(pkg.version),
  },
  build: {
    chunkSizeWarningLimit: 1600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-phaser',
              test: /node_modules[\\/]phaser/,
              priority: 20,
            },
            {
              name: 'vendor-firebase',
              test: /node_modules[\\/]@?firebase/,
              priority: 20,
            },
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|i18next|react-i18next)/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
})
