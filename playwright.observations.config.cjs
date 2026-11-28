const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
 testDir:'./tests',testMatch:'reference-observations.spec.cjs',workers:1,timeout:180000,
 reporter:'list',use:{browserName:'chromium',colorScheme:'dark',locale:'en-US',timezoneId:'UTC',deviceScaleFactor:1,reducedMotion:'no-preference'}
});
