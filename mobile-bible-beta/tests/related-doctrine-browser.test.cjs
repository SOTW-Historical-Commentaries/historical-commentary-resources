/* Owner iOS report: separate doctrine disclosure and shared inline navigation. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const brand of ['mobile-bible-beta','mobile-bible-sotw']){
   for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
    const context=await browser.newContext({viewport,serviceWorkers:'block'});
    const p=await context.newPage();p.setDefaultTimeout(45000);
    const errors=[];p.on('pageerror',e=>errors.push(String(e)));
    try{
     await p.goto('http://127.0.0.1:8765/'+brand+'/?book=ROM&chapter=12&verse=19&translation=BSB',{waitUntil:'domcontentloaded'});
     assert(await p.evaluate(()=>!!globalThis.SOTWReaderReturn&&!!globalThis.SOTWDiscoveryCore?.renderCitation),'Both shared in-reader navigation and preview must load');
     const mark=p.locator('#verses .jacob-verse-marker[data-jacob-verse="19"]');
     await mark.waitFor({state:'visible'});await mark.click();
     const section=p.locator('#studyOverlay .jacob-related-doctrine').last();
     await section.waitFor({state:'visible'});
     assert.equal(await section.evaluate(el=>el.open),false);
     assert.equal(await section.evaluate(el=>el.previousElementSibling?.classList.contains('jacob-connections')),true,'Doctrine is an independent sibling after Connections');
     assert.equal(await section.evaluate(el=>!!el.closest('.jacob-connections')),false);
     assert.equal(await section.locator(':scope > summary svg').count(),1,'Pillars icon');
     const connection=section.locator('xpath=preceding-sibling::*[1]');
     assert.equal(await connection.evaluate(el=>el.open),false);
     await section.locator(':scope > summary').click();
     assert.equal(await connection.evaluate(el=>el.open),false,'Opening theology does not expand Connections');
     const category=section.locator('.jacob-related-category');
     assert.match(await category.locator(':scope > summary').innerText(),/Theology Proper[\s\S]*Who God Is/);
     await category.locator(':scope > summary').click();
     const book=category.locator('.jacob-related-book').first();
     assert.match(await book.locator(':scope > summary').innerText(),/Psalms/);
     await book.locator(':scope > summary').click();
     const trigger=book.locator('.discovery-inline-trigger');
     assert.match(await trigger.getAttribute('data-raw-citation'),/Psalms 51:4/);
     const spacing=await book.evaluate(el=>{const summary=el.querySelector(':scope > summary');return {row:summary.getBoundingClientRect().height,outerPadding:parseFloat(getComputedStyle(el).paddingTop)+parseFloat(getComputedStyle(el).paddingBottom),trigger:el.querySelector('.discovery-inline-trigger').getBoundingClientRect().height};});
     assert(spacing.row>=44&&spacing.row<=58,'Compact book row retains 44px target');
     assert(spacing.outerPadding<=2,'No stacked wrapper padding');
     assert(spacing.trigger>=44,'Scripture trigger remains touch accessible');
     assert.equal(await book.locator('a.jacob-passage-link').count(),0,'No raw scripture link before preview');
     const original=p.url();
     const inline=book.locator('.jacob-doctrine-commentary');
     assert.equal(await inline.count(),1,'Exact published commentary available');
     assert.equal(await inline.evaluate(el=>el.open),false);
     assert.equal(await inline.locator('.native-commentary').count(),0,'Lazy loading');
     await inline.locator(':scope > summary').click();
     await inline.locator('[class="native-commentary"]').waitFor({state:'visible'});
     assert.equal(await inline.locator('.commentary-section').count(),0,'Psalm is a single-topic entry');
     const published=await p.evaluate(async()=> (await (await fetch('../api/jacob-lannom/v1/current-commentary.json')).json()).entries.filter(e=>['PSA.51.4','ROM.12.19'].includes(e.scopeKey)).map(e=>[e.scopeKey,e.commentary]));
     const expected=Object.fromEntries(published);
     assert.equal(await inline.locator('.native-copy').textContent(),expected['PSA.51.4'],'Full exact accepted commentary');
     assert.equal(await inline.locator('.jacob-connections,.jacob-related-doctrine').count(),0,'No recursive study trees');
     const roman=category.locator('.jacob-related-book').last();
     await roman.locator(':scope > summary').click();
     const longer=roman.locator('.jacob-doctrine-commentary');
     await longer.locator(':scope > summary').click();
     await longer.locator('.native-commentary').waitFor({state:'visible'});
     assert.equal(await longer.locator('.jacob-doctrine-commentary-title').textContent(),'Leave vengeance to God','Preserve published title capitalization');
     assert.equal(await longer.locator('.jacob-doctrine-commentary-title').evaluate(el=>getComputedStyle(el).textTransform),'none','No inherited uppercase styling');
     assert.equal(await longer.locator('.commentary-section').count(),4,'Romans retains all four accepted headings');
     assert.equal(await longer.locator('.commentary-section[open]').count(),0);
     assert.equal(await longer.locator('.native-copy').evaluateAll(nodes=>nodes.map(n=>n.textContent).join('')),expected['ROM.12.19']);
     await longer.locator('.commentary-section>summary').first().click();
     assert.equal(await longer.locator('.commentary-section[open]').count(),1);
     assert.equal(p.url(),original,'Commentary expansion stays on source passage');
     await trigger.click();
     await book.locator('.discovery-inline-text p').first().waitFor({state:'visible'});
     assert.equal(p.url(),original,'Preview does not navigate');
     await book.locator('.discovery-inline-close').click();
     assert.equal(await trigger.getAttribute('aria-expanded'),'false');
     await trigger.click();
     const link=book.locator('.discovery-inline-book');await link.waitFor({state:'visible'});
     const compactPreview=await book.evaluate(el=>{const panel=el.querySelector('.discovery-inline-preview'),last=panel.querySelector('.discovery-inline-text p:last-child'),icon=panel.querySelector('.discovery-inline-book'),summary=el.querySelector(':scope > summary');const a=last.getBoundingClientRect(),b=icon.getBoundingClientRect();return {margin:parseFloat(getComputedStyle(summary).marginBottom),iconHeight:b.height,iconWidth:b.width,verticalOverlap:Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top),horizontalGap:b.left-a.right,overflow:panel.scrollWidth-panel.clientWidth};});
     assert(compactPreview.margin<=1,'No inherited summary bottom margin');
     assert(compactPreview.iconHeight>=44&&compactPreview.iconWidth>=44,'Bible icon keeps full tap target');
     assert(compactPreview.verticalOverlap>0&&compactPreview.horizontalGap>=0,'Bible icon beside, not below or over, final verse');
     assert(compactPreview.overflow<=1,'Preview must not overflow horizontally');
     assert.match(await link.getAttribute('href'),/book=PSA&chapter=51&verse=4&translation=BSB/);
     await p.evaluate(()=>{window.__doctrineNavigationSentinel='same-document';});
     await link.click();
     await p.waitForURL(/book=PSA&chapter=51&verse=4&translation=BSB/);
     assert.equal(await p.evaluate(()=>window.__doctrineNavigationSentinel),'same-document','No document reload or new Safari context');
     assert.equal(context.pages().length,1);
     const back=p.locator('#sotwTrailOpen');await back.waitFor({state:'visible'});await back.click();
     await p.waitForURL(/book=ROM&chapter=12&verse=19&translation=BSB/);
     await section.waitFor({state:'visible'});
     assert.equal(await section.evaluate(el=>el.open),true,'Return restores doctrine disclosure');
     await section.locator('.discovery-inline-trigger[aria-expanded="true"]').first().waitFor({state:'visible'});
     await section.locator('.jacob-doctrine-commentary[data-scope-key="PSA.51.4"][open] .native-copy').waitFor({state:'visible'});
     await section.locator('.jacob-doctrine-commentary[data-scope-key="ROM.12.19"][open] .commentary-section[open]').waitFor({state:'visible'});
     assert.deepEqual(errors,[],'No page errors');
     console.log('PASS '+brand+' '+viewport.width+': independent theology, inline preview, same-document navigation and return');
    }finally{await context.close();}
   }
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
