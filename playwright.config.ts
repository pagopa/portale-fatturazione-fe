import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  workers: 1,
  projects: [
    // Setup project
    { name: 'setup', testMatch: /.*\.setup\.ts/ },

    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Use prepared auth state.
        headless: false,
        baseURL: 'http://localhost:3000',
        storageState: 'tests/playwright/.auth/user.json',
      },
      // i test admin girano solo nel progetto admin
      testIgnore: /tests[\\/]admin[\\/]/,
      dependencies: ['setup'],
    },

    {
      name: 'chromium-admin',
      testMatch: /tests[\\/]admin[\\/].*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        headless: false,
        baseURL: 'http://localhost:3000',
        storageState: 'tests/playwright/.auth/admin.json',
      },
      dependencies: ['setup'],
    }
  ],
});