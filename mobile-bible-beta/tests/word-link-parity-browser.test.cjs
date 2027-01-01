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
 const linked=require('node:vm').runInNewContext(code+';websterLinkedHeadword',{sotwWebsterData});
 const resolve=(w,id='strongs:G1849',ed='KJV1769')=>linked(w,id,ed);
 assert.equal(resolve('powers'),'powers'); // no verified Webster record ID
 sotwWebsterData.power[0][2]=41698;
 for(const w of ['powers','powers.','powers,'])assert.equal(resolve(w),'power');
 for(const w of ['Powers','James','Jesus','news','glass','axes','leaves','power’s','powered','power'])assert.equal(resolve(w),w);
 for(const id of [null,'strongs:G1411','strongs:H1849'])assert.equal(resolve('powers',id),'powers');
 for(const ed of ['ASV1901','WEBSTER1833','BSB'])assert.equal(resolve('powers','strongs:G1849',ed),'powers');
 sotwWebsterData.powers=[['powers','exact entry',999]];
 assert.equal(resolve('powers.'),'powers');
 for(const [word,base,id] of [['sons','son',50513],['days','day',14218],['walked','walk',60703],['knoweth','know',31715],
 ['hath', 'have', 25924],
 ['has', 'have', 25924],
 ['things', 'thing', 54586],
 ['words', 'word', 61982],
 ['years', 'year', 62210],
 ['servants', 'servant', 48871],
 ['nations', 'nation', 36341],
 ['priests', 'priest', 42348],
 ['kings', 'king', 31589],
 ['enemies', 'enemy', 19093],
 ['disciples', 'disciple', 16236],
 ['daughters', 'daughter', 14200],
 ['prophets', 'prophet', 42815],
 ['mountains', 'mountain', 35850],
 ['reigned', 'reign', 45171],
 ['says', 'say', 47605],
 ['saith', 'say', 47605],
 ['fathers', 'father', 21334],
 ['eyes', 'eye', 20952],
 ['hands', 'hand', 25642],
 ['cities', 'city', 10056],
 ['princes', 'prince', 42401],
 ['waters', 'water', 60916],
 ['gods', 'god', 24607],
 ['hosts', 'host', 27138],
 ['cubits', 'cubit', 13706],
 ['works', 'work', 61993],
 ['ways', 'way', 61038],
 ['places', 'place', 40755],
 ['elders', 'elder', 18480],
 ['sins', 'sin', 49649],
 ['offerings', 'offering', 37552],
 ['inhabitants', 'inhabitant', 29619],
 ['stones', 'stone', 51924],
 ['heavens', 'heaven', 26125],
 ['houses', 'house', 27185],
 ['times', 'time', 54900],
 ['gates', 'gate', 23944],
 ['ears', 'ear', 18116],
 ['hearts', 'heart', 26048],
 ['heads', 'head', 25977],
 ['beasts', 'beast', 5314],
 ['descendants', 'descendant', 15327],
 ['vessels', 'vessel', 60130],
 ['lips', 'lip', 32780],
 ['trees', 'tree', 55696],
 ['idols', 'idol', 27708],
 ['brothers', 'brother', 7445],
 ['horses', 'horse', 27061],
 ['tribes', 'tribe', 55768],
 ['generations', 'generation', 24068],
 ['chariots', 'chariot', 9316],
 ['garments', 'garment', 23893],
 ['shekels', 'shekel', 49166],
 ['bones', 'bone', 6733],
 ['peoples', 'people', 39772],
 ['angels', 'angel', 2468],
 ['names', 'name', 36275],
 ['saints', 'saint', 47218],
 ['captains', 'captain', 8366],
 ['pillars', 'pillar', 40562],
 ['judgments', 'judgment', 31343],
 ['flocks', 'flock', 22345],
 ['villages', 'village', 60272],
 ['rams', 'ram', 44034],
 ['lambs', 'lamb', 31870],
 ['rulers', 'ruler', 46968],
 ['wings', 'wing', 61699],
 ['abominations', 'abomination', 178],
 ['walls', 'wall', 60710],
 ['horns', 'horn', 27014],
 ['goats', 'goat', 24589],
 ['doors', 'door', 17442],
 ['faces', 'face', 21009],
 ['souls', 'soul', 50636],
 ['scribes', 'scribe', 47991],
 ['signs', 'sign', 49518],
 ['officers', 'officer', 37556],
 ['commandments', 'commandment', 11029],
 ['statutes', 'statute', 51562],
 ['pieces', 'piece', 40489],
 ['sacrifices', 'sacrifice', 47142],
 ['cometh', 'come', 10983],
 ['died', 'die', 15826],
 ['began', 'begin', 5518],
 ['dwelt', 'dwell', 18064],
 ['begat', 'beget', 5503],
 ['departed', 'depart', 15133],
 ['replied', 'reply', 45665],
 ['families', 'family', 21176],
 ['carried', 'carry', 8565],
 ['doth', 'do', 17253],
 ['looked', 'look', 33098],
 ['didst', 'do', 17253],
 ['sinned', 'sin', 49649],
 ['buried', 'bury', 7743],
 ['giveth', 'give', 24324],
 ['maketh', 'make', 33661],
 ['goeth', 'go', 24582],
 ['lived', 'live', 32905],
 ['declares', 'declare', 14476],
 ['mayest', 'may', 34290],
 ['appeared', 'appear', 3125],
 ['doeth', 'do', 17253],
 ['branches', 'branch', 7080],
 ['liveth', 'live', 32905],
 ['hearkened', 'hearken', 26040],
 ['remained', 'remain', 45386],
 ['oxen', 'ox', 38665],
 ['known', 'know', 31715],
 ['drew', 'draw', 17690],
 ['others', 'other', 38155],
 ['ones', 'one', 37700],
 ['yourselves', 'yourself', 62288],
 ['acts', 'act', 635],
 ['greater', 'great', 25024],
 ['hearest', 'hear', 26035],
 ['Hearest', 'hear', 26035],
 ['knowest', 'know', 31715],
 ['Knowest', 'know', 31715],
 ['heareth', 'hear', 26035],
 ['Heareth', 'hear', 26035],
 ['bringeth', 'bring', 7321],
 ['taketh', 'take', 53769],
 ['speaketh', 'speak', 50810],
 ['loveth', 'love', 33194],
 ['endureth', 'endure', 19086],
 ['eateth', 'eat', 18186],
 ['dwelleth', 'dwell', 18064],
 ['seeth', 'see', 48370],
 ['goest', 'go', 24582],
 ['keepeth', 'keep', 31479],
 ['sitteth', 'sit', 49741],
 ['believeth', 'believe', 5616],
 ['seeketh', 'seek', 48388],
 ['toucheth', 'touch', 55259],
 ['walketh', 'walk', 60703],
 ['receiveth', 'receive', 44531],
 ['worketh', 'work', 61993],
 ['causeth', 'cause', 8855],
 ['abideth', 'abide', 118],
 ['remaineth', 'remain', 45386]]){
  delete sotwWebsterData[base];delete sotwWebsterData[word.toLowerCase()];
  assert.equal(lookup(word).length,0);
  sotwWebsterData[base]=[[base,'entry',id]];
  assert.equal(lookup(word+',')[0]?.[2],id);
  const cap=word[0].toUpperCase()+word.slice(1);
  assert.equal(lookup(cap).length,['Hearest','Knowest','Heareth'].includes(cap)?1:0);
  sotwWebsterData[word.toLowerCase()]=[[word,'exact',999]];
  assert.equal(lookup(word+'.')[0]?.[2],999);
 }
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
