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
   if(!p||!e||e.scopeType!==row.evidenceScopeType||!formal.has(row.formal))return false;
   if(row.evidenceLevel==='PASSAGE_THEME_IN_CHAPTER_CONTEXT'){
    const source=routing.parse(e.scopeKey);
    return e.scopeType==='CHAPTER_INTRODUCTION'&&source?.hasChapter&&!source.hasVerse&&source.book===p.book&&source.chapter===p.chapter;
   }
   if(row.scopeKey!==e.scopeKey||['CHAPTER_INTRODUCTION','BOOK_OVERVIEW'].includes(e.scopeType))return false;
   if(row.evidenceLevel==='EXACT_PUBLISHED_NODE_SCOPE')return !!row.nodeRef&&e.supportingOccasions?.some(o=>o.nodeRef===row.nodeRef&&o.sermonId===row.sermonId&&Array.isArray(o.cueIds)&&o.cueIds.length);
   return row.evidenceLevel==='ACCEPTED_READER_SCOPE';
  });
 }
 function plan(data,entries,entry,selectedVerse,books,routing){
  const rows=eligibleRows(data,entries,routing);
  const matching=rows.filter(row=>{
   if(row.evidenceScopeKey!==entry?.scopeKey)return false;
   if(row.evidenceLevel!=='PASSAGE_THEME_IN_CHAPTER_CONTEXT')return true;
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
    seen.set(row.scopeKey,{scope:row.scopeKey,parsed,contextual:row.evidenceLevel==='PASSAGE_THEME_IN_CHAPTER_CONTEXT',current:current.has(row.formal+'|'+row.scopeKey)});
   }
   const sorted=[...seen.values()].sort((a,b)=>order.get(a.parsed.book)-order.get(b.parsed.book)||a.parsed.chapter-b.parsed.chapter||a.parsed.verse-b.parsed.verse||a.parsed.endVerse-b.parsed.endVerse);
   const grouped=new Map();
   for(const row of sorted){if(!grouped.has(row.parsed.book))grouped.set(row.parsed.book,{name:row.parsed.bookName,code:row.parsed.book,references:[]});grouped.get(row.parsed.book).references.push(row);}
   if(sorted.length)result.push({formal:category.formal,plainLabel:category.plainLabel,count:sorted.length,books:[...grouped.values()]});
  }
  return result;
 }
 function render(parent,model,routing,edition){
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
  title.append(make('strong','','Related Doctrine'),make('small','','Systematic theology connections'));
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
     list.append(li);
    }
    bookFold.append(list);doctrine.append(bookFold);
   }
   section.append(doctrine);
  }
  parent.append(section);return true;
 }
 root.SOTWRelatedDoctrine={eligibleRows,plan,render};
})(typeof globalThis==='object'?globalThis:this);
