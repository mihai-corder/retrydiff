import {defineConfig} from '@playwright/test';
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '0';
export default defineConfig({testDir:'./tests',testMatch:'*.e2e.ts',workers:1,
  use:{baseURL:'http://127.0.0.1:4178',browserName:'chromium',locale:'en-US',viewport:{width:1440,height:950}},
  webServer:{command:'npm run dev -- --port 4178 --strictPort',url:'http://127.0.0.1:4178',reuseExistingServer:false}
});