// Optional inline study. Only the user's explicit request fetches an index shard.
(()=>{
 const base=new URL('occ/',document.currentScript.src),style=document.createElement('style');
 style.textContent=`
 .oc-study{--oc:#a7d5e2;--rule:#829eac44;font:15px/1.45 system-ui;text-align:left;width:100%;min-width:0;box-sizing:border-box}
 .beta-light .oc-study{--oc:#21586c}
 body.mobile-beta .oc-study button{background:none;border:none;border-radius:0;color:var(--oc);padding:4px 0;font:inherit;cursor:pointer;min-height:36px}
 body.mobile-beta .oc-study .oc-open{display:inline-flex;align-items:center;gap:7px;font-size:14px;font-weight:550}
 .oc-study .oc-list{max-height:min(47vh,390px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;margin:0 0 8px}
 .oc-study .oc-info{font-size:13px;color:var(--oc);margin:1px 0 7px}
 .oc-study .oc-book{border-top:1px solid var(--rule)}
 body.mobile-beta .oc-study .oc-book>button{display:flex;width:100%;align-items:center;gap:10px;min-height:43px;text-align:left}
 .oc-study .oc-book>button span{margin-left:auto;font-size:14px}
 .oc-study .oc-book>button:after{content:'›';font-size:20px}
 .oc-study .oc-book>button[aria-expanded=true]:after{content:'⌄';transform:none}
 .oc-study .oc-refs{display:flex;gap:0 14px;flex-wrap:wrap;padding:0 4px 7px}
 body.mobile-beta .oc-study .oc-refs button{font-size:14px;text-decoration:underline;text-underline-offset:3px}
 .oc-study .oc-reading{width:100%;padding:9px 0 12px;font:17px/1.45 Georgia,serif}
 body.mobile-beta .oc-study .oc-reading button{float:right;min-width:36px;font:21px system-ui}

 body.mobile-beta .oc-study,body.mobile-beta .oc-study *{box-sizing:border-box;min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere}
 .oc-study .oc-book>button:after{flex:0 0 20px;height:20px;text-align:center;line-height:20px}
 body.mobile-beta .oc-study .oc-list{overflow-x:hidden;overflow-y:auto}
 body.mobile-beta .oc-study .oc-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
 body.mobile-beta .oc-study .oc-bar button{min-height:38px;font:600 13px system-ui;display:inline-flex;align-items:center;gap:5px}
 body.mobile-beta .oc-study .oc-bar .lex-webster{margin-left:auto;color:var(--accent)}
 body.mobile-beta .oc-study .oc-open[aria-expanded=true] svg{display:none}
 .oc-open[aria-expanded=true]:before{content:'×';font:21px/1 system-ui}
 body.mobile-beta .oc-study .oc-reading{flex:0 0 100%;display:flow-root}
 body.mobile-beta .oc-study .oc-refs button{width:auto}
 body.mobile-beta .oc-study .oc-bar .oc-single{text-decoration:underline;text-underline-offset:3px;font-weight:400}
 body.mobile-beta #studyWordDetail:has(>.oc-study)>.lex-actions>.lex-webster{position:absolute;right:10px;top:37px}
 body.mobile-beta #studyWordDetail:has(>.oc-study)>.word-summary-head{min-height:38px;margin:0;padding-right:48px;overflow-wrap:anywhere}
 body.mobile-beta #studyWordDetail:has(>.oc-study)>.word-summary-title{padding-right:48px;overflow-wrap:anywhere}
 body.mobile-beta #studyWordDetail:has(>.oc-study)>.lex-actions:has(>.lex-webster:only-child){display:contents!important}
 body.mobile-beta #studyWordDetail>.oc-study{width:calc(100% + 28px);max-width:none}
 body.mobile-beta #studyWordDetail .oc-list{max-height:clamp(200px,36svh,330px);overflow-anchor:none}
 body.mobile-beta .oc-study .oc-info{margin:1px 0 4px}
 @media(prefers-reduced-motion:no-preference){.oc-panel,.oc-refs,.oc-single{animation:ocReveal .115s ease-out}}
 @keyframes ocReveal{from{opacity:0;transform:translateY(-3px)}}
 #studyWordDetail .oc-refs button[aria-busy=true],.oc-single[aria-busy=true]{text-decoration-style:dotted!important;opacity:.7}
 .oc-study [hidden]{display:none!important}`;
 document.head.append(style);
 const make=(tag,cls,txt)=>{const n=document.createElement(tag);n.className=cls;if(txt)n.textContent=txt;return n};
 const btn=(cls,txt)=>{let n=make('button',cls,txt);n.type='button';return n};
 const expand=(b,on)=>b.setAttribute('aria-expanded',String(on));
 const labels={BSB:'BSB',KJV1769:'KJV',ASV1901:'ASV 1901',WEBSTER1833:'Webster 1833'};
 const count=(n,s)=>n.toLocaleString('en-US')+' '+s+(n===1?'':'s');
 function show(panel,id,ed,encoded){
  const groups=new Map();let value=0,total=0,unique=0;
  for(const part of encoded?encoded.split('.'):[]){
   value+=parseInt(part,36);const b=BOOKS[Math.floor(value/1e6)],ref=value%1e6;
   if(!groups.has(b))groups.set(b,new Map());
   const refs=groups.get(b);if(!refs.has(ref))unique++;
   refs.set(ref,(refs.get(ref)||0)+1);total++;
  }
  const unit=ed==='BSB'?'occurrence':ed==='KJV1769'?'tag':'link';
  panel.replaceChildren(make('div','oc-info',labels[ed]+' · '+(total?count(total,unit)+' in '+count(unique,'verse')+' · '+count(groups.size,'book'):'No indexed '+unit+'s for this edition.')));
  const list=make('div','oc-list');panel.append(list);
  let previous;
  for(const [b,refs] of groups){
   const row=make('div','oc-book'),toggle=btn('',b.name),n=[...refs.values()].reduce((a,v)=>a+v,0);
   toggle.append(make('span','',count(n,unit)));expand(toggle,false);
   const links=make('div','oc-refs');links.hidden=true;row.append(toggle,links);list.append(row);
   toggle.onclick=()=>{
    if(previous&&previous!==toggle)previous.click();
    links.hidden=!links.hidden;expand(toggle,!links.hidden);previous=links.hidden?null:toggle;
    if(links.hidden){links.replaceChildren();return}
    const entries=[...refs];let i=0,reading,pending;
    function page(){
     const stop=Math.min(i+24,entries.length);
     for(;i<stop;i++){
      const [ref,times]=entries[i],ch=Math.floor(ref/1000),v=ref%1000;
      const label=readerBookDisplay(b.code).label+' '+ch+':'+v;
      const link=btn('',label+(times>1?' ×'+times:''));links.append(link);
      link.onclick=async()=>{
       const quick=panel.closest('#studyWordDetail');
       const single=link.classList.contains('oc-single');
       if(quick){
        if(pending===link)return;
        pending?.removeAttribute('aria-busy');pending=link;
        link.setAttribute('aria-busy','true');
       }else reading?.remove();
       const box=make('div','oc-reading'),x=btn('','×'),text=make('div','','Loading…');
       x.setAttribute('aria-label','Close verse');let restore;
       x.onclick=()=>{box.remove();if(quick){pending?.removeAttribute('aria-busy');pending=null;if(!single)list.scrollTop=restore}link.focus({preventScroll:true})};
       box.append(x,make('div','oc-info',label+' · '+EDITIONS[ed][0]),text);if(!quick){reading=box;link.after(box);x.focus({preventScroll:true})}
       try{
        const [,repo,folder]=EDITIONS[ed],data=await getJson('https://raw.githubusercontent.com/'+repo+'/main/data/'+folder+'/'+b.slug+'/chapters/'+String(ch).padStart(2,'0')+'.json');
        if(data.edition_id!==ed||data.book_code!==b.code||Number(data.chapter)!==ch)throw Error();
        const verse=data.verses.find(r=>r.id===b.code+'.'+ch+'.'+v);
        text.textContent=verse?.spans?.map(s=>s.text).join('')||'Verse text unavailable in this edition.';
       }catch{text.textContent='Unable to load this verse.'}
       if(!quick){if(box.isConnected)box.scrollIntoView({block:'nearest'});return}
       if(pending!==link||!link.isConnected)return;
       link.removeAttribute('aria-busy');pending=null;
       // Keep the selected reference row stable until the verse is ready.
       const before=link.getBoundingClientRect().top;
       reading?.remove();reading=box;
       if(single)panel.append(box);
       else{
        list.scrollTop+=link.getBoundingClientRect().top-before;
        restore=list.scrollTop;
        let end=link;
        while(end.nextElementSibling&&end.nextElementSibling.offsetTop===link.offsetTop)end=end.nextElementSibling;
        end.after(box);
        const area=list.getBoundingClientRect(),rect=box.getBoundingClientRect();
        list.scrollTop+=Math.min(rect.top-area.top,Math.max(0,rect.bottom-area.bottom));
       }
       if(document.activeElement===link||document.activeElement===document.body)x.focus({preventScroll:true});
       if(single||box.getBoundingClientRect().bottom>innerHeight||box.getBoundingClientRect().top<0)box.scrollIntoView({block:'nearest'});
      };
     }
     if(i<entries.length){const more=btn('','More references ›');links.append(more);more.onclick=()=>{more.remove();page()}}
    }
    page();list.scrollTop+=toggle.getBoundingClientRect().top-list.getBoundingClientRect().top;requestAnimationFrame(()=>toggle.scrollIntoView({block:'nearest'}));
   };
   if(unique===1&&panel.closest('#studyWordDetail')){
    toggle.click();const link=links.firstChild;link.className='oc-single';
    const opener=panel.previousElementSibling.firstChild;
    opener.after(link);list.remove();
   }
  }
 }
 window.addOccurrences=(parent,tags)=>{
  const ed=state.edition;if(!Object.hasOwn(labels,ed))return;
  for(const id of new Set(tags.map(x=>x.replace(/^strongs:/,'').replace(/^([HG])0+/,'$1')).filter(x=>/^[HG][1-9]\d*$/.test(x)))){
   const root=make('div','oc-study'),button=btn('oc-open','Occurrences · '+id),panel=make('div','oc-panel');
   button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.8" fill="none"><circle cx="8" cy="8" r="5.7"/><path d="M12 12l6 6"/></svg>');
   expand(button,false);panel.hidden=true;parent.append(root);const bar=make('div','oc-bar');bar.append(button);root.append(bar,panel);
   if(tags.length===1&&(parent.id==='studyWordDetail'||parent.classList.contains('word-atlas-text')))button.lastChild.textContent='Occurrences';
   button.setAttribute('aria-label','Show occurrences for '+id);
   root.addEventListener('click',e=>e.stopPropagation());
   let home;const title=button.lastChild.textContent;
   button.onclick=async()=>{
    expand(button,panel.hidden);panel.hidden=!panel.hidden;
    button.setAttribute('aria-label',(panel.hidden?'Show':'Close')+' occurrences for '+id);
    if(panel.hidden){button.lastChild.textContent=title;bar.querySelector('.oc-single')?.remove();panel.replaceChildren();for(const [node,y] of home)node.scrollTop=y;button.focus({preventScroll:true});return}
    home=[];for(let n=root.parentElement;n;n=n.parentElement)if(/auto|scroll/.test(getComputedStyle(n).overflowY))home.push([n,n.scrollTop]);
    panel.textContent='Loading occurrences…';
    try{
     const data=await getJson(new URL(ed+'-'+(Number(id.slice(1))%128)+'.json',base).href);
     if(!root.isConnected||panel.hidden)return;
     show(panel,id,ed,data[id]);button.scrollIntoView({block:'nearest'});
     if(panel.getBoundingClientRect().bottom>innerHeight-60)button.scrollIntoView({block:'center'});
    }catch{panel.textContent='Index unavailable. Close and retry.'}
   };
  }
 };
})();
