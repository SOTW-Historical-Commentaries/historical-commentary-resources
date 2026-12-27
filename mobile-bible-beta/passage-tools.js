/* Reading position and compact passage picker. Reader state changes only on verse selection. */
globalThis.installPassageTools=function({pane,toggle,root,parseId,rank,revealPage,openAt}){
 const header=$('modernReaderHeader');
 const track=document.createElement('div');track.id='sectionTrack';
 track.innerHTML='<button id="sectionTitle" type="button">Book Outlines</button><div role="progressbar" aria-label="Chapter progress" aria-valuemin="0" aria-valuemax="100"><i></i></div>';
 header.append(track);
 const label=track.firstChild,bar=track.lastChild;
 let headings=[],code='',current=null,frame=0;
 async function follow(){
  const book=state.book;
  if(code!==book){
   code=book;headings=[];current=null;update();
   try{
    const cat=await getJson(new URL('catalog.json',root).href);
    const item=cat.books.find(b=>b.book_code===book);
    if(cat.source_id!=='berean-book-outlines'||!item||!/^[a-z0-9-]+\.json$/.test(item.path))throw Error('Outline catalog');
    const data=await getJson(new URL(item.path,root).href);
    if(code!==book)return;
    if(data.book_code!==book||data.source_id!==cat.source_id||data.nodes.length!==item.node_count||data.translation_independent!==true)throw Error('Outline identity');
    headings=data.nodes.map(n=>({...n,start:parseId(n.range?.start_verse_id)}))
     .filter(n=>n.start?.book===book&&n.navigation?.status==='canonical_index_verified')
     .sort((a,b)=>rank(a.start)-rank(b.start)||a.depth-b.depth);
   }catch(e){if(code===book)code='';console.warn('Outline heading unavailable',e)}
  }
  schedule();
 }
 function update(){
  frame=0;
  const verses=pane.querySelectorAll('button.reader-verse[data-verse]');
  if(!verses.length)return;
  const top=pane.getBoundingClientRect().top+pane.clientTop+10;
  const last=pane.scrollHeight-pane.clientHeight;
  let pos=0;
  if(last>1&&pane.scrollTop>=last-1)pos=verses.length-1;
  else if(pane.scrollTop>1)while(pos<verses.length-1&&verses[pos].getBoundingClientRect().bottom<=top)pos++;
  const num=Number(verses[pos].dataset.verse);
  const progress=pos/Math.max(1,verses.length-1);
  bar.firstChild.style.transform='scaleX('+progress+')';
  bar.setAttribute('aria-valuenow',Math.round(progress*100));
  current=headings.filter(n=>rank(n.start)<=state.chapter*1000+num).at(-1);
  const text=current?.heading||'Book Outlines';
  if(label.textContent!==text)label.textContent=text;
  label.title='Open book outline · '+text;label.setAttribute('aria-label','Open book outline');
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update)}
 pane.addEventListener('scroll',schedule,{passive:true});
 new ResizeObserver(schedule).observe(pane);
 new MutationObserver(follow).observe(pane,{childList:true});
 follow();
 label.onclick=()=>openAt(current?.id);
 const grid=document.createElement('button');grid.id='passageTiles';grid.type='button';
 grid.title='Choose book, chapter and verse';grid.setAttribute('aria-label',grid.title);
 grid.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="3"/><path stroke-linecap="round" d="M7 7.5h.25M11 7.5h6M7 12h.25M11 12h6M7 16.5h.25M11 16.5h6"/></svg>';
 toggle.before(grid);
 const dialog=document.createElement('dialog');dialog.id='tilePane';dialog.setAttribute('aria-label','Choose a passage');
 dialog.innerHTML='<div class="steps"></div><div class="choices"></div>';document.body.append(dialog);
 const steps=dialog.firstChild,choices=dialog.lastChild;
 let book,chapter,request=0,prior;
 function button(text,action){
  const el=document.createElement('button');el.type='button';el.textContent=text;el.onclick=action;return el;
 }
 const names=['Book','Chapter','Verse'];
 names.forEach((name,i)=>steps.append(button(name,()=>draw(i))));
 const cancel=button('×',()=>dialog.close());cancel.setAttribute('aria-label','Cancel passage selection');steps.append(cancel);
 function fit(){
  if(!dialog.open)return;
  if(document.body.classList.contains('desktop-workspace')){
   const r=pane.getBoundingClientRect();
   Object.assign(dialog.style,{left:r.left+'px',width:r.width+'px',top:r.top+'px',height:(Math.min(innerHeight,r.bottom)-r.top)+'px'});
   return;
  }
  dialog.style.left=dialog.style.width='';
  const y=header.getBoundingClientRect().bottom;
  dialog.style.top=y+'px';dialog.style.height=Math.max(1,innerHeight-y)+'px';
 }
 function finish(){
  ++request;pane.style.removeProperty('visibility');grid.focus({preventScroll:true});revealPage(pane,true);
 }
 dialog.onclose=finish;
 dialog.onclick=e=>{if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top)dialog.close()};
 window.addEventListener('resize',fit);const resize=new ResizeObserver(fit);resize.observe(header);resize.observe(pane);
 grid.onclick=()=>{
  prior={book:state.book,chapter:state.chapter,verse:state.verse,edition:state.edition};
  book=bookInfo();chapter=state.chapter;
  dialog.showModal();fit();pane.style.visibility='hidden';draw(0);revealPage(dialog,false);
 };
 async function draw(i){
  const token=++request;
  names.forEach((_,j)=>{const b=steps.children[j];if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
  steps.children[i].focus({preventScroll:true});dialog.scrollTop=0;
  const heading=document.createElement('h2');heading.setAttribute('aria-live','polite');choices.replaceChildren(heading);
  function section(name){
   const title=document.createElement('h2');title.textContent=name;
   const tiles=document.createElement('div');tiles.className='tiles';
   choices.append(title,tiles);return tiles;
  }
  function tile(parent,text,description,selected,action){
   const b=button(text,action);b.title=description;b.setAttribute('aria-label',description);
   if(selected)b.setAttribute('aria-current','true');
   parent.append(b);return b;
  }
  if(i===0){
   heading.hidden=true;
   let tiles;
   BOOKS.forEach((b,n)=>{
    if(n===0||b.code==='MAT')tiles=section(n?'New Testament':'Old Testament');
    const display=readerBookDisplay(b.code);
    const el=tile(tiles,display.label,b.name,b.code===book.code,()=>{
     if(b.code!==book.code)chapter=1;book=b;draw(1);
    });
    el.dataset.group=display.group;
   });
  }else{
   heading.textContent=book.name+(i===2?' '+chapter:'');
   const tiles=document.createElement('div');tiles.className='tiles';choices.append(tiles);
   if(i===1){
    for(let n=1;n<=book.chapterCount;n++)tile(tiles,n,book.name+' chapter '+n,n===chapter,()=>{chapter=n;draw(2)});
   }else{
    const ed=EDITIONS[prior.edition];
    heading.textContent+=' · Loading…';
    try{
     const [idx,bible]=await Promise.all([getJson(snapshotRoot(book)+'index/'+book.code+'/'+chapter+'.json'),getJson('https://raw.githubusercontent.com/'+ed[1]+'/main/data/'+ed[2]+'/'+book.slug+'/chapters/'+String(chapter).padStart(2,'0')+'.json')]);
     if(token!==request||!dialog.open)return;
     if(idx.canonical_chapter!==book.code+'.'+chapter||bible.book_code!==book.code||Number(bible.chapter)!==chapter||bible.edition_id!==prior.edition||!bible.verses.length)throw Error();
     heading.textContent=book.name+' '+chapter;
     for(const row of bible.verses){
      const v=Number(row.verse);
      if(!Number.isInteger(v)||v<1||v>idx.verse_count)continue;
      tile(tiles,v,book.name+' '+chapter+':'+v,book.code===prior.book&&chapter===prior.chapter&&v===prior.verse,async()=>{
       if(token!==request||!dialog.open||state.edition!==prior.edition)return;
       // Complete the jump before the return turn transforms verse geometry.
       if(book.code!=='GEN'){
        try{
         const manifest=await getJson(snapshotRoot(book)+'manifest.json');
         if(manifest.snapshot_id!==book.snapshot||!manifest.books?.includes(book.code))throw Error();
        }catch(e){heading.textContent='Unable to verify this book. Tap Verse to retry.';return}
       }
       if(token!==request||!dialog.open||state.edition!==prior.edition)return;
       const follow=currentJacobView();betaCloseSheet();modernPendingJump=null;
       if(state.book===book.code&&state.chapter===chapter){if(!follow)chooseVerse(v);jumpWithJacob(v,follow);dialog.close();return}
       state.book=book.code;state.chapter=chapter;state.verse=v;$('book').value=book.code;
       await loadBook(false);
       if(state.bible?.book_code===book.code&&state.bible.chapter===chapter)jumpWithJacob(v,follow);
       dialog.close();
      });
     }
    }catch(e){if(token===request)heading.textContent='Unable to load verses. Tap Verse to retry.'}
   }
  }
  const selected=choices.querySelector('[aria-current]');
  if(selected&&selected.getBoundingClientRect().bottom>dialog.getBoundingClientRect().bottom)dialog.scrollTop=selected.offsetTop-dialog.clientHeight/2;
 }
};
