"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright-core");
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
try{for(const brand of ["mobile-bible-beta","mobile-bible-sotw"])for(const width of [390,1280]){
 const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390,serviceWorkers:"block"}),page=await ctx.newPage();page.setDefaultTimeout(50000);
 const errors=[];page.on("pageerror",e=>errors.push(String(e)));
 await page.goto("http://127.0.0.1:8765/"+brand+"/?book=ROM&chapter=12&verse=2&translation=ASV",{waitUntil:"domcontentloaded"});
 await page.locator('#verses .reader-verse[data-verse="2"]').click();
 const launch=page.locator("#asvSourceEntry");await launch.waitFor({state:"visible"});
 const before=await page.evaluate(()=>[state.book,state.chapter,state.edition,modernStudyVerse,readerView.scrollTop]);
 await launch.click();
 if(width===390){await page.locator("#asvScanContent").waitFor({state:"visible"});assert.equal(await page.locator("#desktopAsvPane").count(),0);}
 else{
 const pane=page.locator("#desktopAsvPane");await pane.waitFor({state:"visible"});
 const r=await pane.boundingBox(),right=await page.locator('section[aria-label="Commentary comparison"]').boundingBox();assert(r.x+r.width<=right.x+2);assert(r.width>right.width);
 assert(await page.locator("#modernStudyVerse").isVisible());
 const meta=pane.locator(".asv-metadata").first(),prior=await meta.textContent();
 await pane.getByRole("button",{name:"Next page ›",exact:true}).click();assert.notEqual(await meta.textContent(),prior);
 assert.deepEqual((await page.evaluate(()=>[state.book,state.chapter,state.edition,modernStudyVerse])),before.slice(0,4));
 await pane.getByRole("button",{name:"Previous page",exact:false}).click();assert.equal(await meta.textContent(),prior);
 await pane.getByRole("button",{name:"Zoom in",exact:true}).click();assert(await pane.getByRole("button",{name:"Fit page (125%)",exact:true}).isVisible());
 await pane.getByRole("button",{name:"Close original ASV workspace"}).click();await pane.waitFor({state:"detached"});
 assert.deepEqual(await page.evaluate(()=>[state.book,state.chapter,state.edition,modernStudyVerse]),before.slice(0,4));
 await page.waitForFunction(scroll=>Math.abs(readerView.scrollTop-scroll)<2,before[4]);
 await launch.click();await pane.waitFor({state:"visible"});await page.locator("#studyClose").click();assert(await pane.isVisible());assert(await page.locator("#verses").isVisible());
 await pane.getByRole("button",{name:"Close original ASV workspace"}).click();
 }
 assert.deepEqual(errors,[]);await ctx.close();
 }console.log("PASS: desktop original-page split, separate navigation, zoom, close and mobile isolation");}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
