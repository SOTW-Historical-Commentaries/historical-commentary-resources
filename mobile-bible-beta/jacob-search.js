/* Published Jacob Lannom commentary discovery in the SOTW mobile reader.
   Uses current commentary and its published reader index. No synthetic concepts,
   draft SPP records or commentary source mutations. */
(function(root){
'use strict';
const normalize=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
const tokenize=s=>normalize(s).split(/\s+/).filter(Boolean);
const ignored=new Set(['lannom','jacob','pastor','commentary','comments','commentaries','by','from','of','in','on','the','all','show','see','find','about','book']);
function bookHint(tokens,books){
 const hits=[];
 for(const term of tokens){
  if(term.length<3)continue;
  const found=books.filter(b=>normalize(b.name)===term||
    normalize(b.code)===term||normalize(b.name).startsWith(term));
  if(found.length===1)hits.push(found[0].code);
 }
 return new Set(hits).size===1?hits[0]:null;
}
function search(entries,query,books){
 const words=tokenize(query),authorNamed=words.some(w=>w==='lannom'||w==='jacob');
 const matchedBook=bookHint(words,books);
 const tokens=words.filter(w=>!ignored.has(w)&&w.length>=3&&
   !(matchedBook&&books.some(b=>b.code===matchedBook&&
      (normalize(b.name)===w||normalize(b.code)===w||normalize(b.name).startsWith(w)))));
 if(!authorNamed&&!matchedBook&&!tokens.length)return [];
 // An explicit author request can list the full accepted catalog.
 if(!authorNamed&&!matchedBook&&tokens.every(t=>t.length<4))return [];
 const found=[];
 for(const entry of entries||[]){
  if(!entry||typeof entry.scopeKey!=='string'||!String(entry.commentary||'').trim())continue;
  const code=entry.scopeKey.split('.')[0];
  if(matchedBook&&code!==matchedBook)continue;
  const book=books.find(b=>b.code===code);
  if(!book)continue;
  const title=normalize(entry.title),text=normalize(entry.commentary);
  const scope=normalize(entry.scopeKey),bookWords=normalize(book.name);
  const terms=new Set((title+' '+text+' '+scope+' '+bookWords).split(' '));
  if(!tokens.every(t=>terms.has(t)))continue;
  const phrase=normalize(query);
  const score=(title===phrase?70:title.includes(phrase)?48:text.includes(phrase)?28:0)+tokens.reduce((n,t)=>n+(title.includes(t)?8:0)+(scope.includes(t)?5:0)+(text.includes(t)?1:0),0);
  found.push({entry,book,score});
 }
 found.sort((a,b)=>b.score-a.score);
 return found;
}
root.SOTWJacobSearchCore={search,normalize,tokenize,bookHint};
if(typeof document==='undefined'||typeof searchInput==='undefined'||
 typeof searchResults==='undefined'||typeof searchModal==='undefined'||
 typeof BOOKS==='undefined'||typeof getJson!=='function')return;
const css=document.createElement('style');
css.textContent=[
 '.mobile-beta .jacob-search-results{border:1px solid #48616c;border-radius:11px;padding:0 9px 9px;min-width:0}',
 '.mobile-beta .jacob-search-results:not([open]){padding-bottom:0}',
 '.mobile-beta .jacob-search-section{display:list-item;cursor:pointer;font:600 13px/1.4 system-ui;margin:0;padding:13px 6px;color:#b9d9e0}',
 '.mobile-beta .jacob-search-section:focus-visible{outline:2px solid #a6d0d8;outline-offset:-2px}',
 '.mobile-beta .jacob-search-list{display:grid;gap:7px;max-width:100%;min-width:0}',
 '.mobile-beta .jacob-search-hit strong{display:block;font:650 14px/1.35 system-ui;margin-bottom:3px}',
 '.mobile-beta .jacob-search-hit small{font-size:12px;line-height:1.45}',
 '.mobile-beta .jacob-search-more{border:1px solid #5b7780;background:#263b44;color:#ddecf0;border-radius:9px;padding:9px 12px;font:600 13px system-ui;text-align:left}',
 '.mobile-beta.beta-light .jacob-search-results{border-color:#bacfce}',
 '.mobile-beta.beta-light .jacob-search-section{color:#3e6370}',
 '.mobile-beta.beta-light .jacob-search-more{background:#e3edec;color:#314f56;border-color:#a5baba}'
].join('');
document.head.append(css);
let generation=0,loading=null,opening=false;
let searchOrigin=null;
const backToSearch=document.createElement('button');
backToSearch.type='button';backToSearch.className='jacob-back-search';backToSearch.textContent='‹ Back to Search';backToSearch.hidden=true;
studyOverlayHeader.prepend(backToSearch);
function paintSearchOrigin(){
 const fromSearch=!!searchOrigin;
 backToSearch.hidden=!fromSearch;
 studyOverlayHeader.classList.toggle('jacob-search-origin',fromSearch);
 studyOverlayHeader.classList.toggle('jacob-search-author',fromSearch&&studyView==='author');
 studyOverlayBack.textContent=fromSearch&&studyView==='author'?'All Commentary ›':'← Back';
}
const originalOpenLayer=openStudyLayer;
openStudyLayer=function(...args){const result=originalOpenLayer(...args);paintSearchOrigin();return result;};
backToSearch.addEventListener('click',()=>{
 const origin=searchOrigin;
 if(!origin||searchInput.value!==origin.query)return;
 betaCloseSheet();searchOrigin=null;backToSearch.hidden=true;
 searchModal.veil.classList.add('is-open');
 if(typeof positionSearchViewport==='function')positionSearchViewport();
 requestAnimationFrame(()=>{searchResults.scrollTop=origin.scroll;});
});
const originalHide=hideStudyLayer;
hideStudyLayer=function(...args){searchOrigin=null;const result=originalHide(...args);paintSearchOrigin();return result};
async function published(){
 if(!loading)loading=getJson('../api/jacob-lannom/v1/current-commentary.json').then(data=>{
  if(data?.authorId!=='jacob-lannom'||!Array.isArray(data.entries)||
     !data.entries.every(e=>e&&typeof e.scopeKey==='string'&&typeof e.commentary==='string'))
   throw Error('Invalid published Jacob commentary');
  return data.entries;
 }).catch(e=>{loading=null;throw e;});
 return loading;
}
function entryReference(entry,book){
 const p=typeof parseScope==='function'?parseScope(entry.scopeKey):null;
 const chapter=p?.chapter||1,verse=p?.from||1;
 return {book:book.code,chapter,verse,scope:entry.scopeKey,
  display:book.name+(p?.chapter?' '+chapter+(p.from?':'+p.from+(p.to>p.from?'–'+p.to:''):''):''),
  kind:p?.from&&p.to>=p.from?(p.to===p.from?'Verse commentary':'Passage commentary'):'Commentary'};
}
async function openEntry(item,button){
 const entry=item.entry,p=entryReference(entry,item.book);
 if(!Number.isInteger(p.chapter)||p.chapter<1||p.chapter>item.book.chapterCount||
    !Number.isInteger(p.verse)||p.verse<1)return;
 if(opening)return;
 opening=true;button.disabled=true;button.setAttribute('aria-busy','true');
 const origin={query:searchInput.value,scroll:searchResults.scrollTop};
 const old={book:state.book,chapter:state.chapter,verse:state.verse,edition:state.edition};
 let leftSearch=false;
 try{
  const index=await getJson(snapshotRoot(item.book)+'index/'+p.book+'/'+p.chapter+'.json');
  if(index?.canonical_chapter!==p.book+'.'+p.chapter||Number(index.verse_count)<p.verse)
   throw Error('Published chapter/verse not verified');
  if(!searchModal.veil.classList.contains('is-open')||searchInput.value!==origin.query)return;
  const trail=SOTWReaderTrail.capture('search');
  searchInput.blur();searchModal.veil.classList.remove('is-open');
  leftSearch=true;betaCloseSheet();
  const same=state.book===p.book&&state.chapter===p.chapter;
  state.book=p.book;state.chapter=p.chapter;state.verse=p.verse;
  document.getElementById('book').value=p.book;
  if(same&&state.bible)chooseVerse(p.verse);else await loadBook(false);
  if(!state.bible||state.book!==p.book||state.chapter!==p.chapter||
     state.verse!==p.verse||state.bible.book_code!==p.book||state.bible.edition_id!==old.edition)throw Error('Passage load incomplete');
  modernJumpToVerse(p.verse);
  // Use the published, exact author scope even for a chapter introduction
  // or a book overview, which need not have a verse-level Jacob marker.
  modernStudyVerse=p.verse;betaOpen();
  openAuthorCommentary({id:'jacob-lannom',name:'Jacob Lannom',
   kind:'Pastoral Commentary',scopeKey:entry.scopeKey,teachingId:item.teachingId});
  searchOrigin=origin;paintSearchOrigin();
  SOTWReaderTrail.commit(trail);
 }catch(_){
  if(leftSearch){
   betaCloseSheet();
   if(state.book!==old.book||state.chapter!==old.chapter||state.bible?.book_code!==old.book||Number(state.bible?.chapter)!==old.chapter){
    Object.assign(state,old);document.getElementById('book').value=old.book;await loadBook(false);
   }else{chooseVerse(old.verse);}
   searchModal.veil.classList.add('is-open');
   if(typeof positionSearchViewport==='function')positionSearchViewport();
   requestAnimationFrame(()=>{searchResults.scrollTop=origin.scroll;});
  }
  button.setAttribute('title','Unable to open this published passage. Try again.');
  if(typeof setStatus==='function')setStatus('Unable to open this published passage. Try again.',true);
 }finally{opening=false;button.disabled=false;button.removeAttribute('aria-busy');}
}
// Exact owner taxonomy aliases only, restricted to explicit Lannom queries.
const doctrineTerms=new Map();
for(const [formal,terms] of Object.entries({"Prolegomena": ["Theology Basics", "theology basics", "introduction to theology", "theological method", "how we study theology", "systematic theology", "doctrine basics"], "Bibliology": ["The Bible / God's Word", "Bible", "Scripture", "God's Word", "Word of God", "doctrine of Scripture", "doctrine of the Bible", "biblical authority", "authority of Scripture", "inspiration of Scripture", "inerrancy", "preservation of Scripture"], "Theology Proper": ["Who God Is", "doctrine of God", "God the Father", "nature of God", "character of God", "attributes of God", "perfections of God", "names of God", "Trinity", "providence", "creation", "sovereignty of God"], "Christology": ["Jesus Christ", "Jesus", "Jesus Christ", "Christ", "doctrine of Christ", "person of Christ", "work of Christ", "deity of Christ", "Son of God", "incarnation", "atonement", "resurrection of Christ", "ascension", "second coming"], "Pneumatology": ["The Holy Spirit", "Holy Spirit", "Spirit of God", "doctrine of the Holy Spirit", "person of the Holy Spirit", "work of the Holy Spirit", "indwelling", "filling of the Spirit", "fruit of the Spirit", "spiritual gifts", "illumination", "regeneration by the Spirit"], "Anthropology": ["Humanity / The Image of God", "humanity", "mankind", "man", "doctrine of man", "human nature", "image of God", "Imago Dei", "personhood", "body soul spirit", "human constitution", "creation of man"], "Hamartiology": ["Sin and the Fall", "sin", "doctrine of sin", "sinful condition", "sinful nature", "fallen humanity", "the Fall", "lost", "dead in sin", "total depravity", "consequences of sin", "old self"], "Soteriology": ["Salvation", "salvation", "doctrine of salvation", "redemption", "saving grace", "gospel", "atonement", "regeneration", "conversion", "justification", "adoption", "sanctification", "perseverance", "glorification", "union with Christ", "election", "call of the gospel"], "Angelology": ["Angels, Satan, and Demons", "angels", "holy angels", "doctrine of angels", "Satan", "devil", "demons", "demonic", "spiritual beings", "angel of the Lord", "demon possession", "spiritual warfare"], "Ecclesiology": ["The Church", "church", "doctrine of the church", "local church", "body of Christ", "church membership", "church leadership", "elders", "deacons", "church life", "fellowship", "worship", "church discipline", "spiritual gifts in the church", "evangelism", "mission of the church"], "Eschatology": ["Last Things / End Times", "end times", "last things", "future things", "Bible prophecy", "prophecy", "second coming", "return of Christ", "resurrection", "heaven", "hell", "kingdom of God", "millennium", "premillennialism", "future judgments", "rapture", "tribulation", "Daniel's seventy weeks"]})){
 for(const term of [formal,...terms]){
  const key=normalize(term);
  if(key)doctrineTerms.set(key,doctrineTerms.has(key)&&doctrineTerms.get(key)!==formal?null:formal);
 }
}
function doctrineIntent(raw){
 const m=normalize(raw).match(/^(?:jacob )?lannom (.+)$/);
 return m&&doctrineTerms.get(m[1]);
}
let indexPromise;
async function doctrineResults(entries,formal){
 if(!indexPromise)indexPromise=getJson('../mobile-bible-beta/data/related-doctrine.v1.json').catch(err=>{indexPromise=null;throw err});
 const data=await indexPromise, routing=root.SOTWJacobLinks;
 const rows=root.SOTWRelatedDoctrine.eligibleRows(data,entries,routing);
 const books=new Map(BOOKS.map((b,i)=>[b.code,{book:b,i}]));
 const byKey=new Map(entries.map(e=>[e.scopeKey,e])),found=new Map();
 for(const row of rows){
  if(row.formal!==formal)continue;
  const entry=byKey.get(row.evidenceScopeKey),p=routing.parse(row.scopeKey),meta=books.get(p?.book);
  if(!entry||!meta||!p.hasChapter)continue;
  const prior=found.get(row.scopeKey);
  if(prior&&!prior.contextual)continue;
  found.set(row.scopeKey,{entry,...meta,p,scope:row.scopeKey,contextual:row.scopeKey!==row.evidenceScopeKey});
 }
 return [...found.values()].sort((a,b)=>a.i-b.i||a.p.chapter-b.p.chapter||a.p.verse-b.p.verse||a.p.endVerse-b.p.endVerse);
}
// A single public projection, keyed by accepted primary scope and source.
let teachingLoad;
function teaching(){
 return teachingLoad ||= getJson('../mobile-bible-beta/data/teaching.v1.json').then(rows=>{
  const scopes=new Map();
  for(const x of rows){
   if(!x.id||!x.q||!x.a||!Array.isArray(x.refs))throw Error('Invalid teaching row');
   x.titleWords=normalize(x.q);x.words=new Set(tokenize(x.q+' '+x.a));
   if(!x.scope)continue;
   if(!scopes.has(x.scope))scopes.set(x.scope,[]);
   scopes.get(x.scope).push(x);
  }
  return {rows,scopes};
 }).catch(e=>{teachingLoad=null;throw e});
}
const el=(tag,cls,text)=>{
 const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;
};
function answer(x){
 const panel=el('div','jt-answer');
 panel.append(el('div','',x.a));
 const refs=el('details','jt-refs');
 refs.append(el('summary','','Scripture References'));
 refs.addEventListener('toggle',()=>{
  if(!refs.open){refs.querySelectorAll('.discovery-inline-close').forEach(b=>b.click());return}
  if(refs.children.length>1)return;
  for(const key of x.refs){
   const [book,ch,verses]=key.split('.');
   const [lo,hi=lo]=(verses||'').split('-').map(Number);
   const scopes=verses?Array.from({length:hi-lo+1},(_,i)=>book+'.'+ch+'.'+(lo+i)):[key];
   const raw=SOTWJacobLinks.label(key)||key;
   if(!root.SOTWDiscoveryCore?.renderCitation?.(refs,{raw,scopes}))refs.append(el('div','',raw));
  }
 });
 if(x.refs.length)panel.append(refs);
 return panel;
}
function question(parent,x,open=false){
 const row=el('div','jt-row'),btn=el('button','jt-question',x.q);
 btn.type='button';btn.dataset.teachingId=x.id;btn.setAttribute('aria-expanded','false');
 row.append(btn);parent.append(row);
 btn.onclick=()=>{
  const show=btn.getAttribute('aria-expanded')==='false';
  for(const n of parent.querySelectorAll(':scope > .jt-row')){
   n.querySelector('.jt-answer')?.remove();n.firstChild.setAttribute('aria-expanded','false');
  }
  if(show){btn.setAttribute('aria-expanded','true');row.append(answer(x))}
 };
 if(open)btn.click();
 return btn;
}
root.mountTeaching=async(parent,entry,id)=>{
 if(entry.scopeType!=='PASSAGE')return;
 const slot=el('section','jt-section');slot.hidden=true;parent.append(slot);
 try{
  const rows=(await teaching()).scopes.get(entry.scopeKey)?.filter(x=>entry.supportingOccasions.some(o=>o.sermonId===x.source));
  if(!rows?.length||!slot.isConnected)return;
  const title=el('div','jt-heading');
  title.innerHTML='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3H18Q22 3 22 7V14Q22 18 18 18H11L5 22V18Q2 17.5 2 14V7Q2 3 6 3Z M9.5 8C10 4.9 15 5.3 14.5 8.4C14 10 12 10 12 12 M12 14.8h.1"/></svg>Explore the Teaching';
  slot.append(title);slot.hidden=false;
  for(const x of rows){
   const btn=question(slot,x,id===x.id);
   if(id===x.id)requestAnimationFrame(()=>{if(btn.isConnected){btn.scrollIntoView({block:'center'});btn.focus({preventScroll:true})}});
  }
 }catch(_){slot.remove()}
};
const stop=new Set('a an and about are as at be by can did do does for from give has how i in is it its of on or our should that the this to us we what when where who why with would you'.split(' '));
async function findTeaching(raw,entries,seq){
 const term=normalize(raw).replace(/\b(jacob|lannom|explore the teaching)\b/g,' ').trim();
 const author=/\b(jacob|lannom)\b/i.test(raw);
 const words=tokenize(term).filter(w=>!stop.has(w)&&w.length>1);
 if(!words.length&&!(author&&!term))return;
 const {rows}=await teaching();
 if(seq!==generation||raw!==searchInput.value.trim()||!searchModal.veil.classList.contains('is-open'))return;
 const hits=[];
 for(const x of rows){
  if(!words.every(w=>x.words.has(w)))continue;
  const title=x.titleWords.split(' ');
  const score=!term?55:x.titleWords===term?127:x.titleWords.includes(term)?107:words.every(w=>title.includes(w))?96:69;
  hits.push({x,score});
 }
 if(!hits.length)return;
 hits.sort((a,b)=>b.score-a.score);
 const group=el('details','jt-results');
 group.dataset.rank=Math.min(132,hits[0].score+(author?14:0));
 group.append(el('summary','jacob-search-section','Lannom · Explore the Teaching ('+hits.length+')'));
 let offset=0;
 const more=el('button','jt-question','More questions');
 function page(){
  more.remove();
  for(const {x} of hits.slice(offset,offset+10)){
   const entry=x.scope&&entries.find(e=>e.scopeKey===x.scope&&e.supportingOccasions.some(o=>o.sermonId===x.source));
   const book=entry&&BOOKS.find(b=>b.code===x.scope.split('.')[0]);
   const btn=question(group,x);
   if(book){
    btn.onclick=()=>openEntry({entry,book,teachingId:x.id},btn);
    btn.removeAttribute('aria-expanded');
   }
   btn.append(el('small','',book?entryReference(entry,book).display:x.main+' · '+x.date));
  }
  offset+=10;if(offset<hits.length)group.append(more);
 }
 more.onclick=page;
 group.ontoggle=()=>{if(group.open&&!offset)page()};
 searchResults.append(group);
}

function render(results,query,formal){
 if(!results.length)return;

 searchResults.querySelectorAll(':scope > .jacob-search-results').forEach(n=>n.remove());
 const host=document.createElement('details');host.className='jacob-search-results';
 host.open=!!formal;
 if(formal)host.dataset.doctrine=formal;
 if(!/\b(lannom|jacob)\b/i.test(query))host.dataset.rank=Math.min(135,60+results[0].score);
 const title=document.createElement('summary');title.className='jacob-search-section';
 title.textContent=formal?'Lannom · '+formal+' ('+results.length+')':'Lannom Commentary';
 title.setAttribute('aria-label','Toggle '+results.length+' published Jacob Lannom commentary results');
 host.append(title);
 const groups=new Map();
 for(const item of results){
  if(!groups.has(item.book.code))groups.set(item.book.code,[]);
  groups.get(item.book.code).push(item);
 }
 for(const items of groups.values()){
  const book=items[0].book;
  const group=document.createElement('details');group.className='jacob-search-book';
  const heading=document.createElement('summary');heading.textContent=book.name+(formal?' ('+items.length+')':'');
  if(formal)heading.style.cssText='font-size:16px!important;min-height:44px!important;padding-block:7px!important';
  group.append(heading);
  const list=document.createElement('div');list.className='jacob-search-list';group.append(list);
  host.append(group);
  function populate(){
   if(list.dataset.loaded)return;
   list.dataset.loaded='true';
   const fragment=document.createDocumentFragment();
   for(const item of items){
  const b=document.createElement('button');b.type='button';b.className='search-hit jacob-search-hit';
  b.dataset.jacobScope=item.entry.scopeKey;
  const name=document.createElement('strong');name.textContent=item.entry.title;
  const caption=document.createElement('small');
  const p=entryReference(item.entry,item.book);
  // Only a published passage scope is an explicit verse citation.
  // Chapter introductions/book overviews are never assigned to verse 1.
  if(/^([1-3]?[A-Z]{2,3})\.\d+\.\d+(?:-\d+)?$/.test(item.entry.scopeKey)&&
     item.entry.scopeKey.split(".")[0]===item.book.code){
   b.dataset.searchEvidence=JSON.stringify([{type:"jacob",id:item.entry.scopeKey,
    relationship:"ACCEPTED_AUTHOR_PASSAGE_SCOPE",
    targets:[{book:p.book,chapter:p.chapter,verse:p.verse}]}]);
  }
  caption.textContent=p.display+' · '+(item.entry.scopeType==='BOOK_OVERVIEW'?'Book overview':
   item.entry.scopeType==='CHAPTER_INTRODUCTION'?'Chapter introduction':p.kind);
  if(formal){
   const r=item.p;
   name.textContent=(root.readerBookDisplay?.(r.book)?.label||r.book)+' '+r.chapter+(r.hasVerse?':'+r.verse+(r.endVerse>r.verse?'–'+r.endVerse:''):'');
   caption.textContent=(item.contextual?'Chapter introduction · ':'')+item.entry.title;
  }
  b.append(name,caption);
  b.addEventListener('click',()=>openEntry(item,b));fragment.append(b);
 }
 list.append(fragment);
  }
  group.addEventListener('toggle',()=>{if(group.open)populate();});
 }
 // Native disclosures control their own open state; no cascading reset here.
 
 searchResults.append(host);
}
searchInput.addEventListener('input',async()=>{
 const current=++generation;
 const raw=searchInput.value.trim();
 if(!raw||typeof modernParseReference==='function'&&modernParseReference(raw))return;
 try{
  const entries=await published();
  if(current!==generation||raw!==searchInput.value.trim()||
     !searchModal.veil.classList.contains('is-open'))return;
  findTeaching(raw,entries,current).catch(()=>{});
  const formal=doctrineIntent(raw);
  if(formal){
   const hits=await doctrineResults(entries,formal).catch(()=>[]);
   if(current!==generation||raw!==searchInput.value.trim()||!searchModal.veil.classList.contains('is-open'))return;
   if(hits.length){render(hits,raw,formal);return}
  }
  const range=raw.match(/^(.+?\d+:\d+)\s*[-–—]\s*(\d+)$/);
  const start=range&&modernParseReference(range[1]);
  const results=start?search(entries,'Lannom',BOOKS).filter(({entry})=>
   entry.scopeKey===start.book.code+'.'+start.chapter+'.'+start.verse+'-'+Number(range[2]))
   :search(entries,raw,BOOKS);
  render(results,raw);
 }catch(_){/* Search remains usable when the author catalog cannot be loaded. */}
});
})(typeof globalThis==='object'?globalThis:this);
