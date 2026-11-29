/* Real browser QA for canonical book/chapter edges and the approved reader UI. */
"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright-core");
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  for(const brand of ["mobile-bible-beta","mobile-bible-sotw"]){
   for(const width of [390,1280]){
    const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:"block"});
    const page=await ctx.newPage();page.setDefaultTimeout(50000);
    const errors=[];page.on("pageerror",e=>errors.push(String(e)));
    await page.goto("http://127.0.0.1:8765/"+brand+"/?book=GEN&chapter=1&verse=1&translation=BSB",{waitUntil:"domcontentloaded"});
    await page.locator('#verses .reader-verse[data-verse="1"]').waitFor({state:"visible"});
    assert.equal(await page.locator(".chapter-boundary-start").count(),0,"No predecessor before Genesis 1");
    const next=page.locator(".chapter-boundary-end .chapter-next");
    await next.waitFor({state:"visible"});
    assert.equal(await next.getAttribute("aria-label"),"Next chapter: Genesis 2");
    await next.click();
    await page.waitForFunction(()=>state.book==="GEN"&&state.chapter===2&&state.bible?.chapter===2);
    assert.deepEqual(await page.evaluate(()=>({edition:state.edition,verse:state.verse,
     study:document.body.classList.contains("study-open")})),
     {edition:"BSB",verse:1,study:false},"Next chapter preserves translation and does not activate study");
    const back=page.locator(".chapter-boundary-start .chapter-previous");
    assert.equal(await back.getAttribute("aria-label"),"Previous chapter: Genesis 1");
    await back.click();
    await page.waitForFunction(()=>state.book==="GEN"&&state.chapter===1&&state.bible?.chapter===1);
    assert.equal(await page.locator(".chapter-boundary-start").count(),0);
    // Go to the real final chapter of Genesis using the existing verified loader.
    await page.evaluate(async()=>{state.chapter=50;state.verse=1;document.getElementById("chapter").value="50";await loadChapter(true);});
    await page.waitForFunction(()=>state.book==="GEN"&&state.chapter===50&&state.bible?.chapter===50);
    assert.equal(await next.getAttribute("aria-label"),"Next chapter: Exodus 1");
    await next.click();
    await page.waitForFunction(()=>state.book==="EXO"&&state.chapter===1&&state.bible?.book_code==="EXO");
    assert.equal(await page.locator(".chapter-boundary-start .chapter-previous").getAttribute("aria-label"),
      "Previous chapter: Genesis 50");
    assert.equal(await page.evaluate(()=>state.edition),"BSB");
    assert(!await page.locator("body").evaluate(e=>e.classList.contains("study-open")));
    assert.deepEqual(errors,[],"No runtime errors for "+brand+" "+width);
    await ctx.close();
   }
  }
  console.log("PASS: CGBC/SOTW, mobile/desktop, Genesis and Exodus boundaries, translation, no automatic study");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
