"use strict";
const assert=require("node:assert/strict");
// Run independently with --webster-only or before the browser parity checks.
for(const brand of ['mobile-bible-beta','mobile-bible-sotw']){
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../..',brand,'index.html'),'utf8');
 const data={power:1,damnation:2,"one's":3,"well-being":4,"power.":5};
 const sotwWebsterData=Object.fromEntries(Object.entries(data).map(([key,id])=>[key,[[key,'definition',id]]]));
 const code=html.slice(html.indexOf('function normalizeWebsterHeadword('),html.indexOf('function showWebsterDictionary('));
 const lookup=require('node:vm').runInNewContext(code+';websterDefinitionsFor',{sotwWebsterData});
 for(const token of ['power','Power,','POWER:','power;','power?','power!','(power)','[power]','“power!”','"power"','‘power’',"'power'"])
  assert.equal(lookup(token)[0]?.[2],1,brand+' '+token);
 for(const [token,id] of [['damnation.',2],["one's,",3],['one’s!',3],['well-being.',4],['power.',5]])
  assert.equal(lookup(token)[0]?.[2],id,brand+' '+token);
 for(const token of ['powers','powered','power’s','power’','power-less','power less','wellbeing','ones','...'])
  assert.equal(lookup(token).length,0,brand+' '+token);
 console.log('PASS: '+brand+' Webster punctuation and exact eligibility');
}
if(process.argv.includes('--webster-only'))process.exit(0);
const {chromium}=require("playwright-core");
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
try{for(const brand of ["mobile-bible-beta","mobile-bible-sotw"])for(const width of [390,1280])for(const [edition,expected] of [["KJV",10],["ASV",6],["WEBSTER1833",5]]){
 const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390,serviceWorkers:"block"}),page=await ctx.newPage();page.setDefaultTimeout(50000);
 await page.goto("http://127.0.0.1:8765/"+brand+"/?book=ROM&chapter=12&verse=21&translation="+edition,{waitUntil:"domcontentloaded"});
 await page.locator('#verses .reader-verse[data-verse="21"]').click();
 await page.waitForFunction(n=>document.querySelectorAll('#modernStudyVerse .word-target').length===n,expected);
 const inline=await page.locator('#modernStudyVerse .word-target').evaluateAll(nodes=>nodes.map(n=>[Number(n.dataset.wordIndex),n.textContent]));
 await page.locator('#originalLanguageEntry').click();
 const list=page.locator('#studyOverlayBody .word-sequence-list');await list.waitFor({state:"visible"});
 const atlas=await list.evaluate(el=>Array.from(el.children).flatMap((n,i)=>n.classList.contains('word-sequence-card')?[[i,n.querySelector('.word-atlas-head strong').textContent]]:[]));
 assert.deepEqual(inline,atlas,brand+' '+edition+' '+width);
 await ctx.close();
 }console.log("PASS: inline and atlas position parity, both brands/layouts, no new ASV/Webster associations");}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
