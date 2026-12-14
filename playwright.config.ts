import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5491'

export default defineConfig({
  testDir: './tests',
  use: { baseURL, channel: process.env.PW_CHANNEL || 'chrome', reducedMotion: 'reduce' },
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5491 --strictPort',
      url: baseURL,
      env: { VITE_API_BASE_URL: '' },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5492 --strictPort',
      url: 'http://127.0.0.1:5492',
      env: { VITE_API_BASE_URL: '/api/v1' },
    },
  ],
})
