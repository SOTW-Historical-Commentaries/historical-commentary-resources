/* Read-only presentation of existing portable Jacob study assets. */
(function(root){
'use strict';
const BASE='../api/jacob-lannom/v1/',rows=a=>Array.isArray(a)?a:[],str=x=>typeof x==='string'?x.trim():'',norm=x=>str(x).replace(/[–—]/g,'-').replace(/\s+/g,' ');
function scope(raw,books){
 const v=norm(raw);if(!v)return null;const p=root.SOTWJacobLinks?.parse(v);if(p)return p;
 const m=/^(.+?)(?:\s+(\d+)(?::(\d+)(?:-(\d+))?)?)?$/.exec(v);if(!m)return null;
 const b=rows(books).find(b=>[b.name,b.code,b.name==='Psalms'?'Psalm':b.name==='Psalm'?'Psalms':null].some(n=>typeof n==='string'&&n.toLowerCase()===m[1].toLowerCase()));if(!b)return null;
 return root.SOTWJacobLinks?.parse(b.code+(m[2]?'.'+m[2]:'')+(m[3]?'.'+m[3]+(m[4]?'-'+m[4]:''):''))||null;
}
function intersects(a,b){return !!(a&&b&&a.book===b.book&&a.hasChapter===b.hasChapter&&a.hasVerse===b.hasVerse&&(!a.hasChapter||a.chapter===b.chapter&&(!a.hasVerse||a.verse<=b.endVerse&&b.verse<=a.endVerse)));}
function refsOf(n){return [...rows(n?.scripture),...rows(n?.scriptureCommentary).map(x=>x.reference)].filter(x=>typeof x==='string');}
const matches=(refs,target,books)=>refs.some(r=>intersects(scope(r,books),target));
function unique(xs){const seen=new Set();return xs.filter(x=>x.id&&!seen.has(x.id)&&seen.add(x.id));}
const eligible=n=>n?.provenance==='JAKE - EXISTING TEACHING SYNTHESIS'&&!/draft/i.test(String(n.status||''));
function select(entry,docs,books){
 const target=scope(entry.scopeKey,books),occasions=rows(entry.supportingOccasions),discover=[];
 if(!target)return {discover};
 for(const doc of rows(docs)){
  const related=occasions.filter(o=>o.sermonId===doc.sermon?.stableId);if(!related.length)continue;
  const anchors=new Set(related.map(o=>o.nodeRef).filter(Boolean)),nodes=rows(doc.nodes),byId=new Map(nodes.map(n=>[n.id,n]));
  const hit=n=>!!n&&(anchors.has(n.id)||matches(refsOf(n),target,books));
  for(const q of rows(doc.discover)){
   const linked=rows(q.nodeRefs).map(id=>byId.get(id)).filter(Boolean);
   if(!str(q.question)||!str(q.answer)||!linked.length||linked.length!==rows(q.nodeRefs).length||!linked.every(eligible))continue;
   if(!matches(rows(q.scripture),target,books)&&!linked.some(hit))continue;
   discover.push({id:q.id,title:q.question,body:q.answer,refs:[...rows(q.scripture),...linked.flatMap(refsOf)],kind:'Discover'});
  }
 }
 return {discover:unique(discover)};
}
async function prepare(entries,getJson,books){
 const result=new Map();
 try{
  if(!entries.length)return result;
  const cat=await getJson(BASE+'study-assets/catalog.json');
  if(cat?.schemaVersion!=='jacob-portable-study-assets-catalog-v1'||cat.authorId!=='jacob-lannom')return result;
  const ids=new Set(entries.flatMap(e=>rows(e.supportingOccasions).map(o=>o.sermonId)));
  const records=rows(cat.records).filter(r=>ids.has(r.sermonId)&&/^media-[a-z0-9]+$/.test(r.sermonId)&&r.path==='api/jacob-lannom/v1/study-assets/'+r.sermonId+'.json');
  const docs=await Promise.all(records.map(async r=>{
   try{const d=await getJson('../'+r.path);return d?.schemaVersion==='jacob-portable-study-assets-v1'&&d.authorId==='jacob-lannom'&&d.sermon?.stableId===r.sermonId&&d.source?.canonicalSHA256===r.canonicalSHA256?d:null;}catch{return null;}
  }));
  entries.forEach(e=>result.set(e.scopeKey,select(e,docs.filter(Boolean),books)));
 }catch{/* Optional data never replaces accepted commentary. */}
 return result;
}
const bulb='<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 28v-3c-4-2-7-6-7-11a13 13 0 0 1 26 0c0 5-3 9-7 11v3H14zm1 5h10m-8 4h6M20 1v2M2 6l3 2m30 0 3-2M1 18h3m32 0h3"/></svg>';
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
function citations(parent,refs,books){
 const seen=new Set();
 for(const raw of rows(refs)){
  const p=scope(raw,books);if(!p?.hasChapter||!p.hasVerse)continue;
  const key=p.book+'.'+p.chapter+'.'+p.verse+(p.endVerse!==p.verse?'-'+p.endVerse:'');if(seen.has(key))continue;seen.add(key);
  const scopes=Array.from({length:p.endVerse-p.verse+1},(_,i)=>p.book+'.'+p.chapter+'.'+(p.verse+i));
  root.SOTWDiscoveryCore?.renderCitation?.(parent,{raw:root.SOTWJacobLinks.label(key),scopes});
 }
}
function append(parent,data,books){
 const ds=rows(data?.discover);if(!ds.length)return;
 const section=el('section','jacob-explore');
 const details=el('details','jacob-study-group'),summary=el('summary','jacob-study-summary'),icon=el('span','jacob-study-icon'),label=el('span','jacob-study-label');
 icon.innerHTML=bulb;label.append(el('strong','','Discover'));summary.append(icon,label);
 const list=el('div','jacob-study-list');
 for(const x of ds){
  const item=el('details','jacob-study-item');item.dataset.studyId=x.id;
  const content=el('div','jacob-study-content');
  content.append(el('p','jacob-study-copy',x.body));citations(content,x.refs,books);
  item.append(el('summary','',x.title),content);list.append(item);
 }
 details.append(summary,list);section.append(details);parent.append(section);
}
root.SOTWJacobStudy={scope,intersects,select,prepare,append};
})(typeof globalThis==='object'?globalThis:this);
