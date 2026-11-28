const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
  testDir:'./tests',workers:1,timeout:180000,retries:0,
  reporter:[['list'],['@testivai/witness-playwright/reporter']],
  use:{browserName:'chromium',colorScheme:'dark',locale:'en-US',timezoneId:'UTC',deviceScaleFactor:1,reducedMotion:'no-preference'},
  webServer:{command:'python3 -m http.server 4173 --bind 127.0.0.1 --directory build/site',url:'http://127.0.0.1:4173',reuseExistingServer:false},
});
