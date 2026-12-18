/* Shared outline reader. Source labels and ranges are reproduced as printed.
 * No Scripture, study-tool, or translation data is duplicated. */
(()=>{
"use strict";
const edition=document.getElementById("readerEdition"), pane=document.getElementById("verses");
if(!edition||!pane||document.getElementById("sotwOutlineToggle"))return;
const root=new URL("../api/outlines/v1/",location.href);
const key="sotw.reader.outline.v1";
let saved={};try{saved=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch{}
let active=false,busy=false,catalog=null,bookData=null,bookCode=null,readAnchor=null,generation=0,scrollTimer=0;
let expanded=new Set(), children=new Map(), byId=new Map(), lastFocus=null;
const node=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const toggle=node("button","outline-toggle","Outline");toggle.id="sotwOutlineToggle";toggle.type="button";toggle.setAttribute("aria-pressed","false");toggle.setAttribute("aria-controls","sotwOutlinePane");edition.before(toggle);
const style=node("style");style.textContent=
".mobile-beta #sotwOutlineToggle{flex:none;white-space:nowrap;min-height:44px;border:0!important;background:transparent!important;color:inherit!important;padding:0 8px;font:650 14px/1.2 system-ui;cursor:pointer}"+
".mobile-beta #sotwOutlineToggle[aria-pressed=true]{color:#a5cbd6!important}.mobile-beta.beta-light #sotwOutlineToggle[aria-pressed=true]{color:#28778b!important}"+
".mobile-beta #modernReaderHeader .location-actions{display:flex;align-items:center;gap:4px}"+
".mobile-beta #sotwOutlinePane{position:fixed;z-index:45;box-sizing:border-box;background:#11181f;color:#e0e6eb;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:16px 16px calc(24px + env(safe-area-inset-bottom));font:15px/1.5 system-ui;scrollbar-width:thin}"+
".mobile-beta.beta-light #sotwOutlinePane{background:#fff;color:#263c45}"+
"#sotwOutlinePane[hidden]{display:none!important}"+
"body.outline-mode #verses{visibility:hidden!important}body.outline-mode #chapterFooter{visibility:hidden!important}"+
"body.outline-mode #desktopStudyEmpty{visibility:hidden!important}"+
"#sotwOutlinePane .outline-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}"+
"#sotwOutlinePane .outline-title{font-size:19px;font-weight:700;margin:0}"+
"#sotwOutlinePane .outline-book{font:inherit;color:inherit;background:transparent;border:1px solid #74868e;border-radius:6px;padding:7px;max-width:50%}"+
"#sotwOutlinePane .outline-book option{background:#11181f;color:#e0e6eb}.beta-light #sotwOutlinePane .outline-book option{background:white;color:#263c45}"+
"#sotwOutlinePane .outline-source,#sotwOutlinePane .outline-message{font:12px/1.5 system-ui;color:inherit;opacity:.8;margin:0 0 12px}"+
"#sotwOutlinePane a{color:inherit;text-decoration:underline;text-underline-offset:2px}"+
"#sotwOutlinePane .outline-row{display:flex;align-items:flex-start;gap:4px;border-bottom:1px solid rgba(145,170,180,.23);padding:4px 0 4px var(--outline-indent,0px)}"+
"#sotwOutlinePane button{color:inherit;background:transparent;border:0;border-radius:3px;font:inherit;cursor:pointer}"+
"#sotwOutlinePane .outline-disclosure{width:28px;min-width:28px;min-height:44px;font-size:17px;font-weight:600;color:#9cbfcb}"+
".beta-light #sotwOutlinePane .outline-disclosure{color:#397489}"+
"#sotwOutlinePane .outline-disclosure:disabled{visibility:hidden}"+
"#sotwOutlinePane .outline-link{flex:1;min-width:0;text-align:left;min-height:44px;padding:7px 2px;overflow-wrap:anywhere}"+
"#sotwOutlinePane .outline-link strong{display:block;font-weight:650}"+
"#sotwOutlinePane .outline-link span{display:block;font-size:12px;color:#a9c0c9;margin-top:3px}"+
".beta-light #sotwOutlinePane .outline-link span{color:#496d7b}"+
"#sotwOutlinePane button:focus-visible,#sotwOutlinePane select:focus-visible,#sotwOutlineToggle:focus-visible{outline:2px solid #82b5c5;outline-offset:2px}"+
"#sotwOutlinePane .outline-link:disabled{opacity:.65;cursor:default}";
document.head.append(style);
const panel=node("section");panel.id="sotwOutlinePane";panel.hidden=true;panel.setAttribute("aria-label","Bible book outline");document.body.append(panel);
const top=node("div","outline-top"), title=node("h2","outline-title","Book outline"), select=node("select","outline-book");select.setAttribute("aria-label","Outline book");top.append(title,select);
const source=node("p","outline-source");const sourceLink=node("a",null,"Berean Book Outlines");sourceLink.href="https://bereanbible.com/bsb_book_outlines.pdf";sourceLink.target="_blank";sourceLink.rel="noopener noreferrer";source.append(sourceLink);
const msg=node("p","outline-message");msg.setAttribute("role","status");const list=node("div","outline-list");panel.append(top,source,msg,list);
function fit(){if(!active)return;const r=pane.getBoundingClientRect();const desktop=document.body.classList.contains("desktop-workspace");const bottom=desktop?Math.min(innerHeight,r.bottom):innerHeight;Object.assign(panel.style,{left:Math.max(0,r.left)+"px",top:Math.max(0,r.top)+"px",width:Math.max(0,Math.min(r.width,innerWidth-r.left))+"px",height:Math.max(0,bottom-Math.max(0,r.top))+"px"});}
function persist(){if(!bookCode)return;saved.book=bookCode;saved.books=saved.books||{};saved.books[bookCode]={expanded:[...expanded],scroll:panel.scrollTop};try{localStorage.setItem(key,JSON.stringify(saved))}catch{}}
panel.addEventListener("scroll",()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{if(active&&bookData)persist()},120)},{passive:true});
function readKey(){return state.book+"."+state.chapter+"."+state.verse+"."+state.edition}
function hideStudy(){modernStudyVerse=0;betaCloseSheet();pane.querySelectorAll(".is-studying").forEach(el=>el.classList.remove("is-studying"))}
function controls(inert){for(const id of ["readerLocation","desktopPassage"]){const e=document.getElementById(id);if(e)e.inert=inert}}
function close(restore=true){if(!active)return;if(bookData)persist();clearTimeout(scrollTimer);++generation;active=false;panel.hidden=true;pane.inert=false;controls(false);document.body.classList.remove("outline-mode");toggle.textContent="Outline";toggle.setAttribute("aria-pressed","false");if(restore&&readAnchor?.key===readKey())pane.scrollTop=readAnchor.scroll;toggle.focus({preventScroll:true});}
async function json(url){const response=await fetch(url,{cache:"no-cache"});if(!response.ok)throw Error("HTTP "+response.status);return response.json()}
function parseId(id){const m=/^([A-Z0-9]{3})\.(\d+)\.(\d+)$/.exec(id||"");if(!m)return null;return {book:m[1],chapter:Number(m[2]),verse:Number(m[3])}}
function rank(p){return p.chapter*1000+p.verse}
function visible(){const out=[];function visit(parent){for(const item of children.get(parent)||[]){out.push(item);if(expanded.has(item.id))visit(item.id)}}visit(null);return out}
function render(){const scroll=panel.scrollTop;list.replaceChildren();for(const item of visible()){
 const row=node("div","outline-row");row.style.setProperty("--outline-indent",Math.min(item.depth,5)*12+"px");
 const has=!!children.get(item.id)?.length;const disclosure=node("button","outline-disclosure",expanded.has(item.id)?"⌄":"›");disclosure.type="button";disclosure.disabled=!has;
 if(has){disclosure.setAttribute("aria-label",(expanded.has(item.id)?"Collapse ":"Expand ")+item.heading);disclosure.setAttribute("aria-expanded",String(expanded.has(item.id)));disclosure.addEventListener("click",()=>{if(expanded.has(item.id))expanded.delete(item.id);else expanded.add(item.id);render();persist();list.querySelector('[data-disclose="'+item.order+'"]')?.focus({preventScroll:true})});disclosure.dataset.disclose=String(item.order)}
 const link=node("button","outline-link");link.type="button";link.disabled=item.navigation?.status!=="canonical_index_verified";link.append(node("strong",null,item.number+". "+item.heading),node("span",null,item.reference));link.setAttribute("aria-label","Read "+bookData.book_name+" "+item.reference+": "+item.heading);link.addEventListener("click",()=>navigate(item));row.append(disclosure,link);list.append(row)
 }panel.scrollTop=scroll}
async function load(code){const token=++generation;const entry=catalog.books.find(b=>b.book_code===code);if(!entry)return;bookData=null;bookCode=code;select.value=code;msg.textContent="Loading "+entry.book_name+" outline…";list.replaceChildren();
 try{if(!/^[a-z0-9-]+\.json$/.test(entry.path))throw Error("Unexpected outline path");const data=await json(new URL(entry.path,root));if(token!==generation||!active)return;
 if(data.book_code!==code||data.source_id!==catalog.source_id||data.translation_independent!==true||!Array.isArray(data.nodes)||data.nodes.length!==entry.node_count)throw Error("Outline identity mismatch");
 children=new Map();byId=new Map();for(const item of data.nodes){if(byId.has(item.id)||!Number.isInteger(item.depth)||item.depth<0||item.parent_id!==null&&!byId.has(item.parent_id))throw Error("Invalid outline hierarchy");byId.set(item.id,item);const group=children.get(item.parent_id)||[];group.push(item);children.set(item.parent_id,group)}
 bookData=data;const remembered=saved.books?.[code];expanded=new Set(remembered?.expanded?.filter(id=>byId.has(id))||[]);
 if(!remembered){for(const item of data.nodes){if(item.depth===0)expanded.add(item.id);const a=parseId(item.range?.start_verse_id),b=parseId(item.range?.end_verse_id);if(a&&b&&state.book===code&&rank(a)<=state.chapter*1000+state.verse&&rank(b)>=state.chapter*1000+state.verse){let parent=item.parent_id;while(parent){expanded.add(parent);parent=byId.get(parent)?.parent_id}}}}
 msg.textContent=catalog.coverage.available+" of "+catalog.coverage.total+" books available · Select a reference to return to Scripture.";
 render();requestAnimationFrame(()=>{if(active&&token===generation)panel.scrollTop=Number(remembered?.scroll)||0});persist()
 }catch(e){if(token===generation&&active)msg.textContent="Could not load this outline. Select Read and reopen to retry."}}
select.addEventListener("change",()=>{if(busy)return;if(bookData)persist();load(select.value)});
async function open(){if(active)return;active=true;readAnchor={key:readKey(),scroll:pane.scrollTop};hideStudy();pane.inert=true;controls(true);document.body.classList.add("outline-mode");panel.hidden=false;toggle.textContent="Read";toggle.setAttribute("aria-pressed","true");fit();msg.textContent="Loading outlines…";list.replaceChildren();
 try{if(!catalog)catalog=await json(new URL("catalog.json",root));if(!active)return;if(catalog.source_id!=="berean-book-outlines"||!Array.isArray(catalog.books)||!catalog.books.length)throw Error("Invalid outline catalog");select.replaceChildren(...catalog.books.map(b=>new Option(b.book_name,b.book_code)));const code=catalog.books.some(b=>b.book_code===saved.book)?saved.book:catalog.books.some(b=>b.book_code===state.book)?state.book:catalog.books[0].book_code;await load(code)}catch(e){if(active)msg.textContent="Outlines unavailable. Select Read to return to Scripture."}}
async function navigate(item){if(busy||!active)return;const start=parseId(item.range?.start_verse_id),end=parseId(item.range?.end_verse_id);const book=BOOKS.find(b=>b.code===start?.book);if(!book||!end||end.book!==start.book||rank(end)<rank(start)||start.chapter<1||end.chapter>book.chapterCount||start.verse<1||end.verse<1){msg.textContent="This source reference cannot be opened.";return}
 busy=true;toggle.disabled=true;select.disabled=true;panel.setAttribute("aria-busy","true");msg.textContent="Opening "+book.name+" "+item.reference+"…";
 const prior={book:state.book,chapter:state.chapter,verse:state.verse,edition:state.edition,index:state.index,bible:state.bible,scroll:pane.scrollTop};
 try{const editionId=prior.edition;const ed=EDITIONS[editionId];const chapters=[...new Set([start.chapter,end.chapter])];
 const checks=await Promise.all(chapters.map(async chapter=>{const [idx,bib]=await Promise.all([getJson(snapshotRoot(book)+"index/"+book.code+"/"+chapter+".json"),getJson("https://raw.githubusercontent.com/"+ed[1]+"/main/data/"+ed[2]+"/"+book.slug+"/chapters/"+String(chapter).padStart(2,"0")+".json")]);return {chapter,idx,bib}}));
 for(const point of [start,end]){const check=checks.find(x=>x.chapter===point.chapter);if(check?.idx?.canonical_chapter!==point.book+"."+point.chapter||Number(check.idx.verse_count)<point.verse||check.bib?.book_code!==point.book||Number(check.bib.chapter)!==point.chapter||check.bib.edition_id!==editionId||!check.bib.verses?.some(v=>Number(v.verse)===point.verse))throw Error("Reference unavailable in selected edition")}
 if(state.edition!==editionId||!active)throw Error("Reader changed");
 hideStudy();modernPendingJump=null;state.book=start.book;state.chapter=start.chapter;state.verse=start.verse;document.getElementById("book").value=start.book;
 await loadBook(false);
 if(state.book!==start.book||state.chapter!==start.chapter||state.verse!==start.verse||state.edition!==editionId||state.index?.canonical_chapter!==start.book+"."+start.chapter||!state.bible?.verses?.some(v=>Number(v.verse)===start.verse))throw Error("Destination could not load");
 close(false);modernJumpToVerse(start.verse);hideStudy()
 }catch(e){if(state.edition===prior.edition&&state.book===start.book&&state.chapter===start.chapter&&prior.index&&prior.bible){Object.assign(state,prior);document.getElementById("book").value=prior.book;fillNumbers(document.getElementById("chapter"),BOOKS.find(b=>b.code===prior.book).chapterCount,prior.chapter);fillNumbers(document.getElementById("verse"),Number(prior.index.verse_count),prior.verse);chooseVerse(prior.verse);pane.scrollTop=prior.scroll}if(active)msg.textContent="This reference could not be opened in the selected translation. Your previous reading position is preserved."}
 finally{busy=false;toggle.disabled=false;select.disabled=false;panel.removeAttribute("aria-busy")}}
toggle.addEventListener("click",()=>{if(!busy){if(active)close();else open()}});
document.addEventListener("keydown",e=>{if(active&&!busy&&e.key==="Escape"&&!document.querySelector(".modal-scrim.is-open")){e.preventDefault();close()}});
const ro=new ResizeObserver(fit);ro.observe(pane);ro.observe(document.getElementById("modernReaderHeader"));window.addEventListener("resize",fit);window.visualViewport?.addEventListener("resize",fit);
})();
