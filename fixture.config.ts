import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./fixtures', testMatch:'save.spec.ts', outputDir:'.fixture-runs',
  reporter:'list', retries:1, workers:1,
  use:{ browserName:'chromium', trace:'retain-on-failure-and-retries', viewport:{width:760,height:500} }
});