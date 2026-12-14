/* Published relationship consumer: deterministic DOM double, no browser layout claim. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function verify(links,html,sibling,entries,Params=URLSearchParams){
 const root={};new Function('globalThis','URLSearchParams',links)(root,Params);
 class N{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.events={};this.open=false;this.hidden=false;this.className='';this.textContent='';}
  append(...n){this.children.push(...n)}setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]}addEventListener(k,f){this.events[k]=f}click(){this.events.click?.()}get childElementCount(){return this.children.length}
 }
 const document={createElement:t=>new N(t)};
 root.SOTWDiscoveryCore={renderCitation:(li,ref)=>{const n=new N('button');n.ref=ref;li.append(n);return true}};
 const extract=h=>h.slice(h.indexOf('function appendJacobScriptureReferences'),h.indexOf('function renderJacob()'));
 assert.equal(extract(html),extract(sibling));
 const append=new Function('globalThis','document','state','EDITIONS',extract(html)+'\nreturn appendJacobScriptureReferences;')(root,document,{jacob:entries,edition:'BSB'},{BSB:['BSB']});
 const byScope=new Map();let scopeCount=0,categoryCount=0,connectionCount=0;
 for(const entry of entries){
  const parent=new N('div');append(parent,entry);const group=parent.children[0];
  const verseScope=row=>root.SOTWJacobLinks.parse(row.scope)?.hasVerse===true;
  const passageEntries=entries.filter(e=>!['CHAPTER_INTRODUCTION','BOOK_OVERVIEW'].includes(e.scopeType)&&root.SOTWJacobLinks.parse(e.scopeKey)?.hasVerse);
  const expected=new Map();
  for(const row of [...root.SOTWJacobLinks.outbound(entry),...root.SOTWJacobLinks.inbound(passageEntries,entry.scopeKey)].filter(verseScope)){
   const p=root.SOTWJacobLinks.parse(row.scope),scope=p.book+'.'+p.chapter+'.'+p.verse+(p.endVerse!==p.verse?'-'+p.endVerse:''),name=root.SOTWJacobLinks.relationshipName(row.relation),k=name+'|'+root.SOTWJacobLinks.label(scope);
   if(!expected.has(k))expected.set(k,new Set());
   if(row.relation.rationale)expected.get(k).add(row.relation.rationale);
  }
  if(!expected.size){assert(!group);continue;}
  scopeCount++;assert(!group.open);assert.equal(group.dataset.connectionSelection,'');
  const flags=group.children[1].children,panels=group.children[2].children;
  assert.equal(flags.length,panels.length);assert(panels.every(p=>p.hidden));
  const counts={};const seen=new Set();
  for(const [i,flag] of flags.entries()){
   const name=flag.dataset.connectionType,panel=panels[i],list=panel.children[1];counts[name]=list.children.length;
   assert.equal(flag.children[2].textContent,String(list.children.length));assert(panel.children[0].textContent.length>0);
   assert.equal(flag.getAttribute('aria-pressed'),'false');
   for(const li of list.children){
    const last=li.children.at(-1),k=name+'|'+last.ref.raw;
    assert(expected.has(k),'Unexpected connection '+k);assert(!seen.has(k));seen.add(k);
    assert.deepEqual(li.children.slice(0,-1).map(n=>n.textContent),[...expected.get(k)]);
   }
  }
  assert.equal(seen.size,expected.size);categoryCount+=flags.length;connectionCount+=seen.size;
  flags.forEach((flag,i)=>{flag.click();assert.equal(group.dataset.connectionSelection,flag.dataset.connectionType);assert(panels.every((p,j)=>p.hidden===(i!==j)));assert(flags.every((f,j)=>f.getAttribute('aria-pressed')===String(i===j)));});
  flags.at(-1).click();assert(panels.every(p=>p.hidden));assert.equal(group.dataset.connectionSelection,'');
  byScope.set(entry.scopeKey,counts);
 }
 assert.deepEqual(byScope.get('ROM.13.1'),{Supports:9,Parallel:1,Explains:3,Qualifies:7});
 assert.deepEqual(byScope.get('ROM.12.21'),{Explains:1});
 return {scopes:entries.length,scopeCount,categoryCount,connectionCount,rom13:byScope.get('ROM.13.1')};
}
if(require.main===module){
 const base=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(base,p),'utf8');
 console.log(verify(read('jacob-scripture-links.js'),read('index.html'),read('../mobile-bible-sotw/index.html'),JSON.parse(read('../api/jacob-lannom/v1/current-commentary.json')).entries));
}
module.exports={verify};
