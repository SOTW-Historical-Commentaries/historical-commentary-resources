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
function select(entry,docs,registry,books){
 const target=scope(entry.scopeKey,books),occasions=rows(entry.supportingOccasions),discover=[],deep=[],conceptIds=new Set();
 if(!target)return {discover,deep,concepts:[]};
 for(const doc of rows(docs)){
  const related=occasions.filter(o=>o.sermonId===doc.sermon?.stableId);if(!related.length)continue;
  const anchors=new Set(related.map(o=>o.nodeRef).filter(Boolean)),nodes=rows(doc.nodes),byId=new Map(nodes.map(n=>[n.id,n]));
  const hit=n=>!!n&&(anchors.has(n.id)||matches(refsOf(n),target,books));
  for(const n of nodes){
   if(!hit(n)||!eligible(n))continue;
   for(const c of rows(n.concepts))if(c.conceptId)conceptIds.add(c.conceptId);
   const body=str(n.text)||str(n.summary);
   if(rows(n.audiences).includes('deepDive')&&str(n.title)&&body&&norm(body)!==norm(entry.commentary)&&!anchors.has(n.id))deep.push({id:n.id,title:n.title,body,refs:refsOf(n),kind:'Teaching study'});
  }
  for(const q of rows(doc.discover)){
   const linked=rows(q.nodeRefs).map(id=>byId.get(id)).filter(Boolean);
   if(!str(q.question)||!str(q.answer)||!linked.length||linked.length!==rows(q.nodeRefs).length||!linked.every(eligible))continue;
   if(!matches(rows(q.scripture),target,books)&&!linked.some(hit))continue;
   discover.push({id:q.id,title:q.question,body:q.answer,refs:[...rows(q.scripture),...linked.flatMap(refsOf)],kind:'Discover'});
  }
  for(const r of rows(doc.passageResearch?.records)){
   if(r.display?.directDisplayAllowed!==true||!matches([r.reference],target,books)&&!rows(r.nodeRefs).some(id=>anchors.has(id)))continue;
   const s=r.independentStudy||{},body=str(s.provisionalInterpretation);
   if(body)deep.push({id:r.id,title:r.reference,body,refs:[r.reference],kind:'Independent Scripture study',related:rows(r.relatedStudy)});
  }
 }
 const concepts=rows(registry?.concepts).filter(c=>conceptIds.has(c.conceptId)&&c.lifecycleStatus==='APPROVED'&&str(c.label)&&str(c.definition)).map(c=>({id:c.conceptId,title:c.label,body:c.definition,kind:'Concept',refs:[]}));
 return {discover:unique(discover),deep:unique(deep),concepts:unique(concepts)};
}
async function prepare(entries,getJson,books){
 const result=new Map();
 try{
  if(!entries.length)return result;
  const cat=await getJson(BASE+'study-assets/catalog.json');
  if(cat?.schemaVersion!=='jacob-portable-study-assets-catalog-v1'||cat.authorId!=='jacob-lannom')return result;
  const ids=new Set(entries.flatMap(e=>rows(e.supportingOccasions).map(o=>o.sermonId)));
  const records=rows(cat.records).filter(r=>ids.has(r.sermonId)&&/^media-[a-z0-9]+$/.test(r.sermonId)&&r.path==='api/jacob-lannom/v1/study-assets/'+r.sermonId+'.json');
  const [docs,registry]=await Promise.all([Promise.all(records.map(async r=>{
   try{const d=await getJson('../'+r.path);return d?.schemaVersion==='jacob-portable-study-assets-v1'&&d.authorId==='jacob-lannom'&&d.sermon?.stableId===r.sermonId&&d.source?.canonicalSHA256===r.canonicalSHA256?d:null;}catch{return null;}
  })),getJson(BASE+'concepts/v2/registry.json').catch(()=>null)]);
  entries.forEach(e=>result.set(e.scopeKey,select(e,docs.filter(Boolean),registry,books)));
 }catch{/* Optional data never replaces accepted commentary. */}
 return result;
}
const icons={discover:'<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="16"/><path d="M20 1v5m0 28v5M1 20h5m28 0h5M27 13l-4 10-10 4 4-10z"/><path d="m27 13-10 4 6 6z" fill="currentColor"/></svg>',deep:'<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 32V23L8 12m12 11 12-11M20 23V7"/><circle cx="20" cy="35" r="3"/><circle cx="20" cy="23" r="3"/><circle cx="8" cy="12" r="3"/><circle cx="32" cy="12" r="3"/><circle cx="20" cy="5" r="3"/></svg>'};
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
 if(!data)return;const ds=rows(data.discover),deep=[...rows(data.deep),...rows(data.concepts)];if(!ds.length&&!deep.length)return;
 const section=el('section','jacob-explore');section.append(el('h4','jacob-explore-heading','Explore Further'));
 function group(title,caption,items,key){
  if(!items.length)return;
  const details=el('details','jacob-study-group'),summary=el('summary','jacob-study-summary'),icon=el('span','jacob-study-icon'),label=el('span','jacob-study-label');
  icon.innerHTML=icons[key];label.append(el('strong','',title),el('small','',caption));summary.append(icon,label);
  const list=el('div','jacob-study-list');
  for(const x of items){
   const item=el('details','jacob-study-item');item.dataset.studyId=x.id;
   const content=el('div','jacob-study-content');
   if(x.kind!=='Discover')content.append(el('small','jacob-study-kind',x.kind));
   content.append(el('p','jacob-study-copy',x.body));citations(content,x.refs,books);
   for(const r of rows(x.related))if(r.destination?.type==='scripture'&&str(r.destination.reference)){if(str(r.question))content.append(el('p','jacob-study-copy',r.question));citations(content,[r.destination.reference],books);}
   item.append(el('summary','',x.title),content);list.append(item);
  }
  details.append(summary,list);section.append(details);
 }
 group('Discover','Questions, connections and practical insights',ds,'discover');
 group('Deep Dive','Deeper biblical study and connections',deep,'deep');
 parent.append(section);
}
root.SOTWJacobStudy={scope,intersects,select,prepare,append};
})(typeof globalThis==='object'?globalThis:this);
