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
 function plan(data,entries,entry,selectedVerse,books,routing){
  const rows=eligibleRows(data,entries,routing);
  const byScope=new Map(entries.filter(e=>e?.commentary?.trim()).map(e=>[e.scopeKey,e]));
  const matching=rows.filter(row=>{
   if(row.evidenceScopeKey!==entry?.scopeKey)return false;
   if(row.evidenceLevel!=='PASSAGE_THEME_IN_CHAPTER_CONTEXT'||entry?.scopeType==='CHAPTER_INTRODUCTION')return true;
   const p=routing.parse(row.scopeKey);
   return Number.isInteger(selectedVerse)&&selectedVerse>=p.verse&&selectedVerse<=p.endVerse;
  });
  const wanted=new Set(matching.map(row=>row.formal));
  const current=new Set(matching.map(row=>row.formal+'|'+row.scopeKey));
  const order=new Map(books.map((b,i)=>[b.code,i]));
  const result=[];
  for(const category of data?.categories||[]){
   if(!wanted.has(category.formal))continue;
   const seen=new Map();
   for(const row of rows){
    if(row.formal!==category.formal||seen.has(row.scopeKey))continue;
    const parsed=validScope(routing,row.scopeKey);
    if(!parsed||!order.has(parsed.book))continue;
    seen.set(row.scopeKey,{scope:row.scopeKey,parsed,contextual:row.evidenceLevel==='PASSAGE_THEME_IN_CHAPTER_CONTEXT',current:current.has(row.formal+'|'+row.scopeKey),commentaryEntry:row.scopeKey===row.evidenceScopeKey?byScope.get(row.evidenceScopeKey):null});
   }
   const sorted=[...seen.values()].sort((a,b)=>order.get(a.parsed.book)-order.get(b.parsed.book)||a.parsed.chapter-b.parsed.chapter||a.parsed.verse-b.parsed.verse||a.parsed.endVerse-b.parsed.endVerse);
   const grouped=new Map();
   for(const row of sorted){if(!grouped.has(row.parsed.book))grouped.set(row.parsed.book,{name:row.parsed.bookName,code:row.parsed.book,references:[]});grouped.get(row.parsed.book).references.push(row);}
   if(sorted.length)result.push({formal:category.formal,plainLabel:category.plainLabel,count:sorted.length,books:[...grouped.values()]});
  }
  return result;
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
 function render(parent,model,routing,edition,load){
  if(!model.length)return false;
  const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  const fold=(cls,label,description,count)=>{
   const d=make('details',cls);d.open=false;
   const summary=make('summary','jacob-doctrine-summary');
   const copy=make('span','jacob-doctrine-summary-copy');copy.append(make('strong','',label));
   if(description)copy.append(make('small','',description));
   summary.append(copy);if(count!==undefined)summary.append(make('span','jacob-connection-count',String(count)));
   d.append(summary);return d;
  };
  const section=make('details','jacob-scripture-group jacob-scripture-disclosure jacob-related-doctrine');
  section.open=false;
  const summary=make('summary','jacob-connection-summary jacob-doctrine-section-summary');
  const pillars=make('span','jacob-connection-branch');
  pillars.innerHTML='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12 L20 4 L36 12 Z M7 15 H33 M10 17 V30 M20 17 V30 M30 17 V30 M6 32 H34 M4 36 H36"/></svg>';
  const title=make('span','jacob-connection-title');
  const subtitle=make('small','jacob-doctrine-topline');
  subtitle.append(
   make('span','jacob-doctrine-subtitle-full','Explore the same theological subjects across commentary'),
   make('span','jacob-doctrine-subtitle-compact','Related theology across commentary'),
   document.createTextNode(' · '+model.length+' '+(model.length===1?'doctrine':'doctrines'))
  );
  title.append(make('strong','','Discover Related Doctrine'),subtitle);
  summary.append(pillars,title);section.append(summary);
  for(const category of model){
   const doctrine=fold('jacob-related-category',category.formal,category.plainLabel,category.count);
   for(const book of category.books){
    const bookFold=fold('jacob-related-book',book.name,null,book.references.length);
    const list=make('ul','jacob-scripture-list jacob-doctrine-references');
    for(const ref of book.references){
     const scope=routing.parse(ref.scope);if(!scope?.hasVerse)continue;
     const li=make('li','');
     if(ref.current)li.append(make('small','jacob-doctrine-reference-note','This passage'));
     if(ref.contextual)li.append(make('small','jacob-doctrine-reference-note','Passage theme from chapter introduction'));
     const scopes=Array.from({length:scope.endVerse-scope.verse+1},(_,i)=>scope.book+'.'+scope.chapter+'.'+(scope.verse+i));
     // Use the actual Connections renderer: translation-aware inline text,
     // close control, and book icon handled by the existing in-app return router.
     // No direct href fallback that could open Safari from the installed PWA.
     const rendered=root.SOTWReaderReturn&&root.SOTWDiscoveryCore?.renderCitation?.(li,{raw:routing.label(ref.scope),scopes});
     if(!rendered)li.append(make('span','jacob-doctrine-reference-note',routing.label(ref.scope)+' (preview unavailable)'));
     if(ref.commentaryEntry?.scopeKey===ref.scope)appendInlineCommentary(li,ref.commentaryEntry,routing,load);
     list.append(li);
    }
    bookFold.append(list);doctrine.append(bookFold);
   }
   section.append(doctrine);
  }
  parent.append(section);return true;
 }
 root.SOTWRelatedDoctrine={eligibleRows,plan,render,commentaryForScope,appendInlineCommentary,outerDetails,snapshotInline,restoreInline};
})(typeof globalThis==='object'?globalThis:this);
