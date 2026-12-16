import {previewOrigin} from './scripts/ports.mjs'
import {defineConfig} from '@playwright/test'
import {launchOptions} from './scripts/renderer.mjs'
export default defineConfig({
 testDir:'./tests/e2e',
 timeout:150_000,
 fullyParallel:false,
 workers:1,
 retries:0,
 expect:{timeout:10_000,toHaveScreenshot:{maxDiffPixelRatio:.008,threshold:.19,animations:'disabled'}},
 snapshotPathTemplate:'{testDir}/baseline/{platform}/{arg}{ext}',
 reporter:[['line'],['json',{outputFile:'test-results/playwright.json'}]],
 use:{
  browserName:'chromium',
  launchOptions,
  baseURL:previewOrigin,
  viewport:{width:1280,height:720},
  deviceScaleFactor:1,acceptDownloads:true,
  screenshot:'only-on-failure',
  trace:'retain-on-failure',
 },
 webServer:{command:'npm run preview',url:previewOrigin,reuseExistingServer:true,timeout:30_000}
})
