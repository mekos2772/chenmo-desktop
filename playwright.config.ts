import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir:'./tests/e2e',fullyParallel:false,workers:1,reporter:'list',
 use:{baseURL:'http://127.0.0.1:5174',channel:'chrome',headless:true,trace:'retain-on-failure',screenshot:'only-on-failure'},
 webServer:{command:'./node_modules/.bin/vite --host 127.0.0.1 --port 5174 --strictPort',url:'http://127.0.0.1:5174',reuseExistingServer:!process.env.CI,timeout:120000},
});
