/* Archived study routing remains testable; neither public reader loads the withdrawn consumer. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),base=path.join(__dirname,'..'),root={};
new Function('globalThis',fs.readFileSync(path.join(base,'jacob-scripture-links.js'),'utf8'))(root);
new Function('globalThis',fs.readFileSync(path.join(base,'jacob-study-assets.js'),'utf8'))(root);
const api=root.SOTWJacobStudy,books=[{code:'ROM',name:'Romans'},{code:'PSA',name:'Psalms'}];
assert.equal(api.scope('Romans 12:17–18',books).scope,'ROM.12.17-18');
assert.equal(api.scope('Psalm 2:6',books).scope,'PSA.2.6');
assert(!api.intersects(api.scope('Romans 12',books),api.scope('Romans 12:21',books)));
const read=p=>JSON.parse(fs.readFileSync(path.join(base,'..',p),'utf8'));
const cat=read('api/jacob-lannom/v1/study-assets/catalog.json'),author=read('api/jacob-lannom/v1/current-commentary.json'),docs=cat.records.map(r=>read(r.path));
const entry=author.entries.find(e=>e.scopeKey==='ROM.12.21'),r=api.select(entry,docs,books);
assert.deepEqual(r.discover.map(x=>x.id),['media-lopbt8.d04']);
assert.deepEqual(Object.keys(r),['discover']);
assert.deepEqual(api.select(entry,[],books),{discover:[]});
const eighteen=author.entries.find(e=>e.scopeKey==='ROM.12.18');
assert.deepEqual(api.select(eighteen,docs,books).discover.map(q=>q.id),['media-wqvm4d.discover1']);
for(const p of ['index.html','../mobile-bible-sotw/index.html']){
 const html=fs.readFileSync(path.join(base,p),'utf8');
 assert(html.includes("section('Referenced Scriptures'"));
 assert(html.includes('   appendJacobScriptureReferences(container,entry);'));
 assert(!html.includes('SOTWJacobStudy')&&!html.includes('jacob-study-assets.js'));
 const fn=html.slice(html.indexOf('function appendJacobScriptureReferences'),html.indexOf('function renderJacob()'));
 assert(fn.indexOf('li.append(reason)')<fn.indexOf('renderCitation?.(li'));
 assert(fn.includes('group.open=false'));
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(m[2].trim()){if(m[1].includes('application/ld+json'))JSON.parse(m[2]);else new Function(m[2]);}
}
api.prepare([entry],async()=>{throw Error('offline')},books).then(m=>{assert.equal(m.size,0);console.log('Jacob study routing, permission and missing-data checks PASS');}).catch(e=>{console.error(e);process.exitCode=1;});
