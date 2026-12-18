/* iPhone-width Chromium: evidence-scoped doctrine badges appear on Jacob's
   commentary entry, not generically on Bible verses or unrelated entries. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({headless:true,
  executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},
   deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await ctx.newPage();page.setDefaultTimeout(45000);
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const base='http://127.0.0.1:8765/mobile-bible-beta/';
  await page.goto(base+'?book=ACT&chapter=6&verse=1&translation=BSB',{waitUntil:'domcontentloaded'});
  const marker=page.locator('#verses .jacob-verse-marker[data-jacob-verse="1"]');
  await marker.waitFor({state:'visible'});
  assert.equal(await page.locator('#doctrineTags').count(),0,
   'Generic verse-level doctrine display must be removed');
  await marker.click();
  await page.locator('#studyOverlay.is-open').waitFor({state:'visible'});
  const badge=page.locator('#studyOverlay .jacob-doctrine:not([hidden])');
  await badge.waitFor({state:'visible'});
  assert.match(await badge.innerText(),/Doctrine & study terms/);
  assert.match(await badge.innerText(),/The Church/);
  assert.match(await badge.innerText(),/Ecclesiology/);
  assert.match(await badge.innerText(),/church leadership/);
  assert.match(await badge.innerText(),/deacons/);
  assert.equal(await page.locator('.jacob-doctrine').count(),1);
  // A different accepted Jacob entry with no approved doctrine mapping must
  // not inherit Acts/Ecclesiology, despite overlapping broad subjects.
  await page.goto(base+'?book=ROM&chapter=12&verse=17&translation=BSB',{waitUntil:'domcontentloaded'});
  const romanMarker=page.locator('#verses .jacob-verse-marker[data-jacob-verse="17"]');
  await romanMarker.waitFor({state:'visible'});
  await romanMarker.click();
  await page.locator('#studyOverlay.is-open').waitFor({state:'visible'});
  assert.match(await page.locator('#studyOverlay').innerText(),/Refuse Retaliation/);
  assert.equal(await page.locator('#studyOverlay .jacob-doctrine:not([hidden])').count(),0,
   'No unreviewed Roman revenge doctrine is inferred');
  // Chapter context has an approved narrower ACT.2.1-4 theme. Its badge must
  // state that limited passage instead of claiming blanket chapter coverage.
  await page.goto(base+'?book=ACT&chapter=2&verse=1&translation=BSB',{waitUntil:'domcontentloaded'});
  const intro=page.locator('#verses .jacob-chapter-intro');
  await intro.waitFor({state:'visible'});
  await intro.click();
  await page.locator('#studyOverlay.is-open').waitFor({state:'visible'});
  const contextual=page.locator('#studyOverlay .jacob-doctrine:not([hidden])');
  await contextual.waitFor({state:'visible'});
  const content=await contextual.innerText();
  assert.match(content,/Passage theme · Acts 2:1-4/);
  assert.match(content,/The Holy Spirit/);
  assert.match(content,/Pneumatology/);
  assert.match(content,/not a separate verse-by-verse exposition/i);

  // Related Doctrine is appended after the existing connection panels; both
  // branded readers use the same exact-scope projection and responsive DOM.
  for(const brand of ['mobile-bible-beta','mobile-bible-sotw']){
   for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
    const context=await browser.newContext({viewport,serviceWorkers:'block'});
    const p=await context.newPage();p.setDefaultTimeout(45000);
    try{
     await p.goto('http://127.0.0.1:8765/'+brand+'/?book=ROM&chapter=12&verse=19&translation=BSB',{waitUntil:'domcontentloaded'});
     const mark=p.locator('#verses .jacob-verse-marker[data-jacob-verse="19"]');
     await mark.waitFor({state:'visible'});await mark.click();
     const section=p.locator('#studyOverlay .jacob-related-doctrine');
     await section.waitFor({state:'attached'});
     assert.equal(await section.evaluate(el=>el.open),false);
     assert.equal(await section.evaluate(el=>el.parentElement.lastElementChild===el),true);
     const connections=section.locator('xpath=..');
     if(!await connections.evaluate(el=>el.open))await connections.locator(':scope > summary').click();
     await section.locator(':scope > summary').click();
     const category=section.locator('.jacob-related-category');
     assert.equal(await category.count(),1);assert.match(await category.locator(':scope > summary').innerText(),/Theology Proper[\s\S]*Who God Is/);
     await category.locator(':scope > summary').click();
     const book=category.locator('.jacob-related-book').first();
     assert.match(await book.locator(':scope > summary').innerText(),/Psalms/);
     await book.locator(':scope > summary').click();
     const passage=book.locator('a');assert.match(await passage.innerText(),/Psalms 51:4/);
     assert.match(await passage.getAttribute('href'),/book=PSA&chapter=51&verse=4&translation=BSB/);
    }finally{await context.close();}
   }
  }
  console.log('PASS: Related Doctrine in both brands at mobile and desktop viewport widths');

  assert.deepEqual(errors,[],'No JavaScript errors');
  console.log('PASS: Jacob-only accepted doctrine/alias badge, untagged Romans, scoped Acts 2 passage theme');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});
