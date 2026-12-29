import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import pkg from './package.json' with { type: 'json' }

const FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const

const gameDir = fileURLToPath(new URL('./', import.meta.url))
const rootDir = fileURLToPath(new URL('../../', import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, rootDir, 'VITE_FIREBASE_')
  const gameEnv = loadEnv(mode, gameDir, 'VITE_FIREBASE_')
  const firebaseDefine = Object.fromEntries(
    FIREBASE_ENV_KEYS.map((key) => [
      `import.meta.env.${key}`,
      JSON.stringify(process.env[key] || rootEnv[key] || gameEnv[key] || ''),
    ]),
  )

  return {
    base: './',
    plugins: [react(), tailwindcss()],
    server: {
      allowedHosts: ['.ngrok-free.app', '.ngrok.io'],
    },
    define: {
      APP_VERSION: JSON.stringify(pkg.version),
      ...firebaseDefine,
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
  }
})
