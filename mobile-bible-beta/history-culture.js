// Independent SOTW supplement. Only the exact accepted passage and occasion qualify.
(()=>{
 const base=document.currentScript.src;
 const asset=name=>new URL('../mobile-bible-sotw/branding/v1/'+name,base).href;
 let request;
 const style=document.createElement('style');
 style.textContent=`
 .sotw-hc{--hc:#a6cbd7;border-top:1px solid #69949e;margin:20px 0 6px;padding:0 5px 10px;font:16px/1.52 system-ui;color:inherit}
 .beta-light .sotw-hc{--hc:#285c71}
 .sotw-hc .hc-toggle{display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:700;padding:14px 0;color:var(--hc);list-style:none}
 .sotw-hc .hc-toggle::-webkit-details-marker{display:none}
 .hc-toggle::after{content:"";margin:0 5px 0 auto;width:7px;height:7px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg)}
 .sotw-hc[open]>.hc-toggle::after{transform:rotate(225deg)}
 .sotw-hc .hc-title{font-size:18px;font-weight:700;line-height:1.3}
 .hc-copy{margin-top:10px}
 .sotw-hc .hc-sources{background:none;border:0;margin:12px 0 0;padding:0;font-size:14px}
 .hc-sources>summary{color:var(--hc);font-weight:650;padding:9px 0;cursor:pointer}
 .sotw-hc .hc-logo{display:block;width:106px;height:auto;margin:15px auto 4px;opacity:.77}
 .sotw-hc .hc-day,.beta-light .sotw-hc .hc-night{display:none}
 .beta-light .sotw-hc .hc-day{display:block}
 `;
 document.head.append(style);
 function add(parent,tag,cls,text){
  const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;parent.append(n);return n;
 }
 function reveal(control,body){
  control.addEventListener('toggle',()=>{
   body.getAnimations?.().forEach(a=>a.cancel());
   if(!control.open){body.querySelectorAll('.discovery-inline-close').forEach(b=>b.click());return}
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)body.animate?.([{opacity:.65},{opacity:1}],{duration:115,easing:'ease-out'});
  });
 }
 window.SOTWHistoryCulture=async(parent,entry)=>{
  if(entry.scopeType!=='PASSAGE')return;
  try{
   request??=fetch(new URL('history-culture.v1.json',base),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).catch(e=>{request=null;throw e});
   const data=await request,item=data.scopes[entry.scopeKey];
   if(!item||!parent.isConnected||!entry.supportingOccasions.some(o=>o.sermonId===item.sermon)||parent.querySelector(':scope > .sotw-hc'))return;
   const card=document.createElement('details');card.className='sotw-hc';card.setAttribute('aria-label','History & Culture by '+data.publisher);
   const title=add(card,'summary','hc-toggle');
   title.innerHTML='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18l-2 4H5L3 3ZM6 7v11m4-8v8m4-8v8m4-11v11M5 18h14l2 3H3Z"/></svg>History &amp; Culture';
   const body=add(card,'div','hc-body');reveal(card,body);
   add(body,'div','hc-title',item.title);
   for(const paragraph of item.paragraphs)add(body,'div','hc-copy',paragraph);
   const sources=add(body,'details','hc-sources');
   add(sources,'summary','','Scripture & Sources');
   const list=add(sources,'div','hc-list');reveal(sources,list);
   for(const ref of item.scripture){
    const [book,ch,range]=ref.split('.'),[lo,hi=lo]=range.split('-').map(Number);
    const scopes=Array.from({length:hi-lo+1},(_,i)=>book+'.'+ch+'.'+(lo+i));
    const raw=window.SOTWJacobLinks.label(ref)||ref;
    if(!window.SOTWDiscoveryCore?.renderCitation?.(list,{raw,scopes}))add(list,'div','',raw);
   }
   if(item.citation)add(list,'div','hc-copy',item.citation);
   for(const [mode,name] of [['night','SOTW_Bible_and_Name_Transparent.png'],['day','Bible_and_Wordmark_Dark_Grey_4x_Transparent.png']]){
    const logo=add(body,'img','hc-logo hc-'+mode);logo.alt=data.publisher;logo.src=asset(name);
   }
   parent.append(card);
  }catch(e){console.warn('History & Culture unavailable',e)}
 };
})();
