import { defineConfig } from '@playwright/test'
export default defineConfig({
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    launchOptions: { executablePath: process.env.BROWSER_PATH },
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: process.env.CI ? 'npm run preview' : 'npm start',
        url: 'http://localhost:3000',
        reuseExistingServer: true,
        timeout: 300000,
      },
})
