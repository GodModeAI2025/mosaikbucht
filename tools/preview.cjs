'use strict';
// A screenshot of this repository's own page, without stored names or invitations.
const path=require('node:path');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
async function run(){
  const browser=await chromium.launch();
  try{
    const pg=await browser.newPage({viewport:{width:1200,height:630},reducedMotion:'reduce',colorScheme:'light',locale:'de-DE'});
    await pg.context().setOffline(true);
    await pg.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await pg.waitForSelector('[data-do="solo"]');await pg.evaluate(()=>document.fonts.ready);
    await pg.screenshot({path:path.resolve(__dirname,'../vorschau.jpg'),type:'jpeg',quality:94});
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
