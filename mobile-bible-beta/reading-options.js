/* Display options only. Keep base IDs for Scripture, share URLs and study. */
(()=>{
'use strict';
const asset=new URL('red-letter/',document.currentScript.src);
const cacheKey='sotw.red-letter.'+location.pathname;
let preference='';
try{preference=localStorage.getItem(cacheKey)||''}catch{}
const overlays=new Map();
let revision=0;
const red=()=>['BSB','KJV1769'].includes(state.edition)&&state.edition===preference;
function sync(){
 const button=$('readerEdition');
 if(red())button.textContent=(state.edition==='BSB'?'BSB':'KJV')+' • R ▾';
 button.title=EDITIONS[state.edition][0]+(red()?' Red Letter':'');
 for(const b of editionModal.panel.querySelectorAll('.edition-option')){
  b.setAttribute('aria-pressed',String(b.dataset.edition===state.edition&&!!b.dataset.red===red()));
 }
}
for(const b of Array.from(editionModal.panel.querySelectorAll('.edition-option'))){
 const id=b.dataset.edition;
 if(!['KJV1769','BSB'].includes(id))continue;
 const option=b.cloneNode(true);
 option.dataset.red='true';
 option.querySelector('strong').textContent=(id==='BSB'?'BSB':'KJV')+' Red Letter';
 option.querySelector('div span').textContent='Words of Jesus in red';
 b.after(option);
 function select(value){
  preference=value;
  try{localStorage.setItem(cacheKey,value)}catch{}
  if(state.edition===id){modernUpdateHeader();paint()}
 }
 b.addEventListener('click',()=>select(''));
 option.addEventListener('click',()=>{
  if(state.edition!==id)b.click();
  select(id);editionModal.veil.classList.remove('is-open');$('readerEdition').focus({preventScroll:true});
 });
}
$('readerEdition').addEventListener('click',sync);
const header=modernUpdateHeader;
modernUpdateHeader=function(...args){header(...args);sync()};
async function paint(){
 const ticket=++revision,data=state.bible,id=state.edition;
 for(const mark of readerView.querySelectorAll('.wj'))mark.replaceWith(mark.textContent);
 if(!red()||!data||data.edition_id!==id)return;
 try{
  if(!overlays.has(id))overlays.set(id,getJson(new URL(id+'.json?v=20261226-reader1',asset).href).catch(e=>{overlays.delete(id);throw e}));
  const entry=(await overlays.get(id))[data.book_code+'.'+data.chapter];
  if(!entry)return;
  const payload=data.verses.map(v=>[v.id,v.edition_verse_id,v.spans.map(s=>[s.kind,s.text])]);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload)));
  if(ticket!==revision||data!==state.bible||!red())return;
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==entry[0])throw Error('Unverified chapter');
  for(const v of data.verses){
   const ranges=entry[1][v.verse];if(!ranges)continue;
   const button=readerView.querySelector('.reader-verse[data-verse="'+v.verse+'"]');
   const text=displayVerseText(v),number=button?.querySelector('.number');
   if(!number||button.textContent!==number.textContent+text)continue;
   const fragment=document.createDocumentFragment();let at=0;
   for(const [start,end] of ranges){
    const span=document.createElement('span');span.className='wj';span.textContent=text.slice(start,end);
    fragment.append(text.slice(at,start),span);at=end;
   }
   fragment.append(text.slice(at));
   if(fragment.textContent===text)button.replaceChildren(number,fragment);
  }
 }catch(e){if(ticket===revision){$('readerEdition').title+=' · Red lettering unavailable';console.warn('Red lettering unavailable',e)}}
}
new MutationObserver(paint).observe(readerView,{childList:true});
modernUpdateHeader();paint();
})();
