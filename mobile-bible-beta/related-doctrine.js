/* Related Doctrine: evidence-scoped Jacob reader projection only. */
(function relatedDoctrineModule(root){
 'use strict';
 const validScope=(routing,scope)=>{const p=routing.parse(scope);return p?.hasVerse&&p.endVerse>=p.verse?p:null;};
 function eligibleRows(data,entries,routing){
  if(data?.schema!=='sotw-reader-related-doctrine-v1'||!Array.isArray(data.entries)||!Array.isArray(data.categories)||!Array.isArray(entries)||!routing)return [];
  const byScope=new Map(entries.filter(e=>e?.commentary?.trim()).map(e=>[e.scopeKey,e]));
  const formal=new Set(data.categories.map(c=>c.formal));
  return data.entries.filter(row=>{
   const p=validScope(routing,row.scopeKey),e=byScope.get(row.evidenceScopeKey);
   // An affirmed chapter-introduction node can seed doctrine categories,
   // but must not be presented as a fabricated verse-level reference.
   const chapterIntro=row.evidenceLevel==='EXACT_PUBLISHED_NODE_SCOPE'&&row.scopeKey===e?.scopeKey&&e?.scopeType==='CHAPTER_INTRODUCTION'&&routing.parse(row.scopeKey)?.hasChapter&&!routing.parse(row.scopeKey)?.hasVerse;
   if((!p&&!chapterIntro)||!e||e.scopeType!==row.evidenceScopeType||!formal.has(row.formal))return false;
   if(row.evidenceLevel==='PASSAGE_THEME_IN_CHAPTER_CONTEXT'){
    const source=routing.parse(e.scopeKey);
    return e.scopeType==='CHAPTER_INTRODUCTION'&&source?.hasChapter&&!source.hasVerse&&source.book===p.book&&source.chapter===p.chapter;
   }
   if(row.scopeKey!==e.scopeKey||e.scopeType==='BOOK_OVERVIEW'||(e.scopeType==='CHAPTER_INTRODUCTION'&&!chapterIntro))return false;
   if(row.evidenceLevel==='EXACT_PUBLISHED_NODE_SCOPE')return !!row.nodeRef&&e.supportingOccasions?.some(o=>o.nodeRef===row.nodeRef&&o.sermonId===row.sermonId&&Array.isArray(o.cueIds)&&o.cueIds.length);
   return row.evidenceLevel==='ACCEPTED_READER_SCOPE';
  });
 }
 const cache=new WeakMap();
 function plan(data,entries,entry,selectedVerse,books,routing){
  let index=cache.get(data);
  if(!index||index.entries!==entries||index.routing!==routing){
   const rows=eligibleRows(data,entries,routing);
   const owners=new Map();
   for(const r of rows){
    if(!owners.has(r.evidenceScopeKey))owners.set(r.evidenceScopeKey,[]);
    owners.get(r.evidenceScopeKey).push(r);
   }
   index={entries,routing,owners};cache.set(data,index);
  }
  const {owners}=index;
  const matching=(owners.get(entry?.scopeKey)||[]).filter(row=>{
   if(row.evidenceScopeKey!==entry?.scopeKey)return false;
   if(row.evidenceLevel!=='PASSAGE_THEME_IN_CHAPTER_CONTEXT'||entry?.scopeType==='CHAPTER_INTRODUCTION')return true;
   const p=routing.parse(row.scopeKey);
   return Number.isInteger(selectedVerse)&&selectedVerse>=p.verse&&selectedVerse<=p.endVerse;
  });
  const wanted=new Set(matching.map(row=>row.formal));
  return (data?.categories||[]).filter(c=>wanted.has(c.formal));
 }
 // Lazy mount only the exact accepted scope, using the existing validated navigation.
 const inlineLoaders=new WeakMap();
 function ensureInline(disclosure){return inlineLoaders.get(disclosure)?.()||Promise.resolve();}
 function outerDetails(pane){return [...pane.querySelectorAll('details')].filter(d=>!d.parentElement.closest('.jacob-doctrine-commentary'));}
 function snapshotInline(pane){
  return [...pane.querySelectorAll('.jacob-doctrine-commentary')].flatMap((d,index)=>d.open?[{index,scope:d.dataset.scopeKey,headings:[...d.querySelectorAll('.native-commentary details')].flatMap((n,i)=>n.open?[i]:[])}]:[]);
 }
 async function restoreInline(pane,saved){
  const hosts=[...pane.querySelectorAll('.jacob-doctrine-commentary')];
  await Promise.all((saved||[]).map(async item=>{
   const d=hosts[item.index];if(!d||d.dataset.scopeKey!==item.scope)return;
   d.open=true;await ensureInline(d);
   const headings=d.querySelectorAll('.native-commentary details');
   for(const i of item.headings||[])if(headings[i])headings[i].open=true;
  }));
 }
 // Only accepted, verse/passage-level published commentary covering the full citation.
 // Prefer exact scope, then the most narrowly covering passage; never chapter intros.
 function commentaryForScope(entries,scope,routing){
  const target=validScope(routing,scope);if(!target||!Array.isArray(entries))return null;
  const matches=entries.flatMap(entry=>{
   if(!entry?.commentary?.trim()||['CHAPTER_INTRODUCTION','BOOK_OVERVIEW'].includes(entry.scopeType))return [];
   const p=validScope(routing,entry.scopeKey);
   return p&&p.book===target.book&&p.chapter===target.chapter&&p.verse<=target.verse&&p.endVerse>=target.endVerse?[{entry,p}]:[];
  });
  matches.sort((a,b)=>(a.p.endVerse-a.p.verse)-(b.p.endVerse-b.p.verse)||Number(b.entry.scopeKey===scope)-Number(a.entry.scopeKey===scope)||a.entry.scopeKey.localeCompare(b.entry.scopeKey));
  return matches[0]?.entry||null;
 }
 function appendInlineCommentary(li,entry,routing,load,targetScope=entry?.scopeKey){
  const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
   if(!entry?.commentary?.trim())return;
   const d=make('details','jacob-doctrine-commentary');d.open=false;d.dataset.scopeKey=entry.scopeKey;d.dataset.introLabel='Jacob Lannom Commentary';
   const s=make('summary','jacob-doctrine-commentary-summary');
   const diamond=make('span','jacob-doctrine-commentary-diamond');diamond.setAttribute('aria-hidden','true');
   s.append(diamond,make('span','jacob-doctrine-commentary-label','Jacob Lannom Commentary'));
   const content=make('div','jacob-doctrine-commentary-content');
   d.append(s,content);li.append(d);
   let task=null;
   const ensure=()=>{
    if(task)return task;
    task=(async()=>{
     content.textContent='Loading commentary…';
     const native=root.SOTWNativeCommentary;
     let nav=null;
     try{if(typeof load==='function'&&native?.loadNavigation)nav=await native.loadNavigation(entry,load);}catch(_){}
     if(!d.isConnected)return;
     content.replaceChildren(make('h4','jacob-doctrine-commentary-title',entry.title||routing.label(entry.scopeKey)));
     if(targetScope!==entry.scopeKey)content.append(make('small','jacob-doctrine-reference-note','Commentary on '+routing.label(entry.scopeKey)));
     // Reuse the established renderer. No nested Connections or Related Doctrine.
     try{if(!native?.render)throw Error('Native commentary unavailable');native.render(content,entry.commentary,entry,'jacob-lannom',nav);}
     catch(_){content.querySelector('.native-commentary')?.remove();const fallback=make('div','native-commentary');fallback.append(make('div','copy native-copy',entry.commentary));content.append(fallback);}
     d.dataset.commentaryReady='true';
    })();
    return task;
   };
   inlineLoaders.set(d,ensure);
   d.addEventListener('toggle',()=>{if(d.open)void ensure();});
   return d;
  }
 function render(parent,model){
  if(!model.length)return false;
  const block=document.createElement('div');
  block.className='discussed';
  block.style.cssText='margin:12px 0 6px;font:14px/1.5 system-ui;color:inherit';
  const title=document.createElement('strong');
  title.textContent='Theological & Doctrinal Themes';
  title.style.cssText='display:block;margin-bottom:3px;font-size:15px';
  block.append(title);
  for(const c of model){
   const row=document.createElement('div');
   row.append(c.formal);
   if(c.plainLabel){
    const note=document.createElement('span');
    note.style.opacity='.8';
    note.textContent=' · '+c.plainLabel;
    row.append(note);
   }
   block.append(row);
  }
  parent.append(block);return true;
 }
 root.SOTWRelatedDoctrine={eligibleRows,plan,render,commentaryForScope,appendInlineCommentary,outerDetails,snapshotInline,restoreInline};
})(typeof globalThis==='object'?globalThis:this);
