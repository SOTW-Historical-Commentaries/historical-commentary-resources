/* Native commentary navigation, read-only presentation. */
(function nativeReader(root){
"use strict";
const names="Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split(" ");
const codes="GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const alias=new Map([...names.map((x,i)=>[x.toLowerCase(),codes[i]]),...codes.map(x=>[x.toLowerCase(),x])]);
const attr=(tag,n)=>tag.match(new RegExp("\\b"+n+"\\s*=\\s*([\"'])(.*?)\\1","i"))?.[2]||"";
function decode(s){return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(all,a)=>{if(a[0]==="#"){const n=a[1].toLowerCase()==="x"?parseInt(a.slice(2),16):Number(a.slice(1));return n>=0&&n<=0x10ffff?String.fromCodePoint(n):all;}return {amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:"\u00a0"}[a.toLowerCase()]||all;});}
function indexed(s){let key="",offsets=[];for(let i=0;i<s.length;i++)if(!/\s/u.test(s[i])){key+=s[i];offsets.push(i);}return {key,offsets};}
function nativeSpans(text,entry){
 const raw=entry?.reader_content_osis||entry?.content_osis;if(typeof raw!=="string"||!raw)return [];
 let key="",stack=[],spans=[];const allowed=new Set(["title","hi","reference","note","foreign","q","l"]);
 for(const m of raw.matchAll(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)){
  const part=m[0];if(part[0]!=="<"){key+=indexed(decode(part)).key;continue;}
  const t=/^<\s*(\/?)\s*([\w:-]+)/.exec(part);if(!t)continue;
  const name=t[2].toLowerCase();if(!allowed.has(name))continue;
  if(t[1]){const top=stack.pop();if(!top||top.name!==name)return [];if(key.length>top.start)spans.push({...top,end:key.length});}
  else if(!/\/\s*>$/.test(part))stack.push({name,start:key.length,type:attr(part,"type"),ref:attr(part,"osisRef"),label:attr(part,"n"),lang:attr(part,"xml:lang")});
 }
 if(stack.length)return [];const ix=indexed(text),at=key.indexOf(ix.key);
 if(!ix.key||at<0||key.indexOf(ix.key,at+1)!==-1)return [];
 return spans.filter(s=>s.start>=at&&s.end<=at+ix.key.length).map(s=>({...s,start:ix.offsets[s.start-at],end:ix.offsets[s.end-at-1]+1})).sort((a,b)=>a.start-b.start||b.end-a.end);
}
function paragraphs(text){const out=[];let at=0;for(const m of text.matchAll(/\n[ \t\r]*\n(?:[ \t\r]*\n)*/g)){const end=m.index+m[0].length;if(text.slice(at,end).trim())out.push({start:at,end});at=end;}if(at<text.length){if(text.slice(at).trim())out.push({start:at,end:text.length});else if(out.length)out[out.length-1].end=text.length;}return out.length?out:[{start:0,end:text.length}];}
function excerpt(s,max=90){const t=s.trim().replace(/\s+/g," ");if(t.length<=max)return t;const i=t.lastIndexOf(" ",max);return t.slice(0,i>25?i:max)+"…";}
function validNavigation(n,e){
 if(!n||!e||n.schemaVersion!==1||n.scopeKey!==e.scopeKey||n.currentVersion!==e.currentVersion||!Array.isArray(n.sections)||!(/^[a-f0-9]{64}$/.test(n.commentarySHA256||"")))return false;
 const t=e.commentary;if(typeof t!=="string")return false;
 const boundary=i=>i===0||i===t.length||!(/[\uD800-\uDBFF]/.test(t[i-1])&&/[\uDC00-\uDFFF]/.test(t[i]));
 let at=0;for(const s of n.sections){if(typeof s.heading!=="string"||!s.heading.trim()||!Number.isInteger(s.start)||!Number.isInteger(s.end)||s.start!==at||s.end<=at||s.end>t.length||!boundary(s.end))return false;at=s.end;}
 return n.sections.length===0||at===t.length;
}
async function loadNavigation(entry,load){
 try{
  if(!entry||!(/^[A-Z0-9]+(?:\.\d+(?:-\d+)?)*$/.test(entry.scopeKey)))return null;
  const n=await load("../api/jacob-lannom/v1/navigation/"+encodeURIComponent(entry.scopeKey)+".json");
  if(!validNavigation(n,entry)||!root.crypto?.subtle)return null;
  const digest=await root.crypto.subtle.digest("SHA-256",new TextEncoder().encode(entry.commentary));
  const hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
  return hex===n.commentarySHA256?n:null;
 }catch(_){return null;}
}
function plan(body,entry,author,navigation){
 if(author==="jacob-lannom"){
  const text=String(body||"");const sections=validNavigation(navigation,entry)?navigation.sections.map(s=>({start:s.start,end:s.end,label:s.heading,kind:"exposition"})):[];
  return {text,sections:sections.length?sections:[{start:0,end:text.length,label:"",kind:"plain"}],notes:[],tags:[],valid:true};
 }
 const text=String(body||"").trim(),tags=nativeSpans(text,entry),paras=paragraphs(text),notes=[],sections=[];
 const add=(start,end,label,kind="exposition")=>{if(end>start)sections.push({start,end,label,kind});};
 for(const t of tags.filter(t=>t.name==="note")){if(notes.some(n=>n.start<=t.start&&n.end>=t.end))continue;notes.push({...t,label:t.label||String(notes.length+1),kind:/^crossReference$/i.test(t.type)?"citation":"footnote"});}
 let end=text.length;
 // Gill's original HelloAO note tail: require ordered markers and matching earlier inline markers.
 if(author==="john-gill"&&Array.isArray(entry?.content_parts)){
  const tail=paras.find(p=>/^\s*\([a-z]\)\s+\S/.test(text.slice(p.start,p.end))&&p.start>0);
  if(tail){const ms=[...text.slice(tail.start).matchAll(/\(([a-z])\)\s+(?=\S)/g)];
   if(ms.length&&ms.every((m,i)=>text.slice(0,tail.start).includes("("+m[1]+")")&&(!i||m[1].charCodeAt(0)===ms[i-1][1].charCodeAt(0)+1))){
    end=tail.start;for(let i=0;i<ms.length;i++){const m=ms[i],start=i?tail.start+m.index:tail.start,stop=i+1<ms.length?tail.start+ms[i+1].index:text.length,body=text.slice(start,stop);
     notes.push({start,end:stop,label:m[1],kind:/\b(?:Vid\.|Operibus|Miscell\.|lib\.|par\.|cap\.|c\.|l\.|p\.)/.test(body)&&body.length<180?"citation":"footnote",tail:true});}
   }
  }
 }
 const ps=paras.filter(p=>p.start<end).map(p=>({...p,end:Math.min(p.end,end)}));let start=0;
 const title=tags.find(t=>t.name==="title"&&text.slice(0,t.start).trim()==="");
 if(title&&ps[0]&&title.end<=ps[0].end&&text.slice(title.end,ps[0].end).trim()===""){add(0,ps[0].end,"","title");start=ps[0].end;}
 if(author==="matthew-henry"&&tags.length){
  const p=ps.find(p=>p.start===start);
  if(p){const nums=tags.filter(t=>t.name==="hi"&&t.type==="super"&&t.start>=p.start&&t.end<=p.end).map(t=>Number(text.slice(t.start,t.end).trim())),a=Number(entry.start_verse),b=Number(entry.end_verse);
   if(Number.isInteger(a)&&Number.isInteger(b)&&b>=a&&nums.length===b-a+1&&nums.every((n,i)=>n===a+i)&&new RegExp("^\\s*"+a+"\\s").test(text.slice(p.start,p.end))){add(p.start,p.end,"Scripture Quotation","quotation");start=p.end;}}
  const pts=[...text.slice(start,end).matchAll(/(?:^|\s)([1-9]\d?)\.\s+That\b/g)];
  if(pts.length>=2&&pts.every((m,i)=>Number(m[1])===i+1)){
   const ix=pts.map(m=>start+m.index+(/\s/.test(m[0][0])?1:0));add(start,ix[0],"","plain");
   ix.forEach((a,i)=>{const b=ix[i+1]??end,s=text.slice(a,b);add(a,b,excerpt(s.match(/^\d+\.\s+That\b[^;:.!?]{8,150}/)?.[0]||s));});start=end;
  }
 }
 if(start<end){
  const remaining=ps.filter(p=>p.end>start).map(p=>({start:Math.max(start,p.start),end:p.end}));
  if(author==="john-gill"){
   let a=start;const blocks=[];for(const p of remaining){const s=text.slice(p.start,p.end).trim();if(p.start>a&&/^[\p{L}][^.!?\n]{2,105}(?:,\s*\.{2,}|:\s)/u.test(s)){blocks.push({start:a,end:p.start});a=p.start;}}blocks.push({start:a,end});
   for(const p of blocks){const s=text.slice(p.start,p.end).trim();add(p.start,p.end,s.match(/^([\p{L}][^.!?\n]{2,105}?)(?:,\s*\.{2,}|:\s)/u)?.[1]||excerpt(s));}
  }else if(author==="john-calvin"){
   const opening=tags.find(t=>t.name==="hi"&&t.type==="italic"&&t.start-start<40&&!notes.some(n=>n.start<=t.start&&n.end>=t.end));add(start,end,opening?excerpt(text.slice(opening.start,opening.end)):"",opening&&end-start>=850?"exposition":"plain");
  }else if(remaining.length>1&&end-start>=850&&(tags.length||author==="jacob-lannom")){
   // Standalone verse/short native header remains open, never a tiny empty-looking disclosure.
   for(const p of remaining){
    const s=text.slice(p.start,p.end).trim(),heading=tags.find(t=>t.start>=p.start&&t.start-p.start<10&&(t.name==="title"||t.name==="hi"&&t.type==="bold"));
    const phrase=author==="adam-clarke"||author==="keil-delitzsch"?s.match(/^([^!?\n]{4,100}?)\s[-–—]\s/)?.[1]:null;
    add(p.start,p.end,heading?excerpt(text.slice(heading.start,heading.end)):phrase||excerpt(s),s.length<80?"plain":"exposition");
   }
  }else add(start,end,"","plain");
 }
 const ranges=[...sections,...notes.filter(n=>n.tail)].sort((a,b)=>a.start-b.start);let cursor=0,ok=true;
 for(const r of ranges){if(r.start!==cursor||r.end<=r.start||r.end>text.length){ok=false;break;}cursor=r.end;}
 if(!ok||cursor!==text.length||ranges.map(r=>text.slice(r.start,r.end)).join("")!==text||notes.some((n,i)=>n.start<0||n.end>text.length||n.end<=n.start||(i&&n.start<notes[i-1].end)||!n.tail&&!sections.some(s=>s.start<=n.start&&s.end>=n.end)))return {text,sections:[{start:0,end:text.length,label:"",kind:"plain"}],notes:[],tags:[],valid:false};
 return {text,sections,notes,tags,valid:true};
}
function scopes(ref){
 const tokens=String(ref||"").replace(/^Bible:/i,"").trim().split(/\s+/),out=[];
 for(const token of tokens){const m=/^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)(?:-(?:([1-3]?[A-Za-z]+)\.(\d+)\.)?(\d+))?$/.exec(token);if(!m)return [];
  const b=alias.get(m[1].toLowerCase()),c=Number(m[2]),a=Number(m[3]),z=Number(m[6]||a);
  if(!b||!c||a<1||z<a||z>176||m[4]&&(alias.get(m[4].toLowerCase())!==b||Number(m[5])!==c))return [];
  for(let v=a;v<=z;v++){const s=b+"."+c+"."+v;if(!root.SOTWJacobLinks?.parse(s))return [];out.push(s);}
 }
 return [...new Set(out)];
}
function render(unit,bodyText,entry,author,navigation){
 const p=plan(bodyText,entry,author,navigation),doc=unit.ownerDocument,mount=doc.createElement("div");mount.className="native-commentary";
 const disclosures=[],targets=new Map(),make=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 function detail(parent,label,kind,open=false){const d=make("details","commentary-section native-"+kind),s=make("summary","",label),c=make("div","commentary-section-content");d.open=open;d.append(s,c);parent.append(d);return {d,c};}
 function link(parent,raw,ref){const s=scopes(ref);if(!s.length||!root.SOTWDiscoveryCore?.renderCitation){parent.append(doc.createTextNode(raw));return;}
  const host=make("span","native-scripture-link");if(!root.SOTWDiscoveryCore.renderCitation(host,{raw,scopes:s})){parent.append(doc.createTextNode(raw));return;}
  const b=host.querySelector(".discovery-inline-trigger");if(b)b.textContent=raw;parent.append(host);
 }
 function marker(parent,n,raw){const b=make("button","native-note-marker",raw||"["+n.label+"]");b.type="button";b.setAttribute("aria-label","Open note "+n.label);b.addEventListener("click",()=>{const t=targets.get(n);if(!t)return;t.group.open=true;t.item.open=true;t.item.scrollIntoView({block:"nearest"});t.item.querySelector("summary")?.focus({preventScroll:true});});parent.append(b);}
 function textNodes(parent,raw,insideNote){
  // Explicit full book names in flattened Gill text only. Unresolved references stay plain.
  if(author==="john-gill"&&root.SOTWJacobLinks?.label){
   const full=codes.map(code=>[root.SOTWJacobLinks.label(code+".1.1").replace(/ 1:1$/,""),code]).sort((a,b)=>b[0].length-a[0].length);
   full.push(["Psalm","PSA"]);const lookup=new Map(full.map(([n,c])=>[n.toLowerCase(),c]));
   const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
   const re=new RegExp("\\b("+full.map(([n])=>esc(n)).join("|")+")\\s+(\\d+):(\\d+)(?:[-–](\\d+))?\\b|\\(([a-z])\\)","gi");let cursor=0;
   for(const m of raw.matchAll(re)){const note=!insideNote&&m[5]?p.notes.find(n=>n.tail&&n.label===m[5]):null;if(!m[1]&&!note)continue;
    parent.append(doc.createTextNode(raw.slice(cursor,m.index)));
    if(note)marker(parent,note,m[0]);else link(parent,m[0],lookup.get(m[1].toLowerCase())+"."+m[2]+"."+m[3]+(m[4]?"-"+m[4]:""));
    cursor=m.index+m[0].length;
   }parent.append(doc.createTextNode(raw.slice(cursor)));return;
  }
  parent.append(doc.createTextNode(raw));
 }
 function slice(parent,a,b,insideNote=false){
  if(b<=a)return;
  const noteSpans=insideNote?[]:p.notes.filter(n=>!n.tail&&n.start>=a&&n.end<=b);
  const refs=p.tags.filter(t=>t.name==="reference"&&t.start>=a&&t.end<=b&&!noteSpans.some(n=>n.start<=t.start&&n.end>=t.end));
  const cuts=new Set([a,b]);for(const t of [...refs,...noteSpans,...p.tags.filter(t=>["hi","foreign"].includes(t.name))])if(t.start<b&&t.end>a){cuts.add(Math.max(a,t.start));cuts.add(Math.min(b,t.end));}
  const offsets=[...cuts].sort((x,y)=>x-y);
  for(let i=0;i<offsets.length-1;i++){const start=offsets[i],end=offsets[i+1],raw=p.text.slice(start,end),n=noteSpans.find(n=>n.start<=start&&n.end>=end);
   if(n){if(start===n.start)marker(parent,n);continue;}
   const ref=refs.find(r=>r.start<=start&&r.end>=end);if(ref){if(start===ref.start)link(parent,p.text.slice(ref.start,ref.end),ref.ref);continue;}
   const styles=p.tags.filter(t=>t.start<=start&&t.end>=end&&["hi","foreign"].includes(t.name));if(!styles.length){textNodes(parent,raw,insideNote);continue;}
   let node=doc.createTextNode(raw);for(const t of styles){const type=t.name==="foreign"?"span":({italic:"em",bold:"strong",super:"sup",sub:"sub","small-caps":"span"})[t.type];if(!type)continue;const el=make(type,t.type==="small-caps"?"native-smallcaps":"");if(t.lang&&/^[a-z]{2,8}(?:-[a-z0-9]+)*$/i.test(t.lang))el.lang=t.lang;el.append(node);node=el;}parent.append(node);
  }
 }
 const exp=p.sections.filter(s=>s.kind==="exposition"&&s.label),compact=exp.length>0&&(author==='jacob-lannom'||p.text.length>=850);
 if(compact&&exp.length>1){const bar=make("div","native-commentary-controls"),b=make("button","native-expand-all","Expand all");b.type="button";bar.append(b);mount.append(bar);
  const sync=()=>{b.textContent=disclosures.length&&disclosures.every(d=>d.open)?"Collapse all":"Expand all";};b.addEventListener("click",()=>{const open=!disclosures.every(d=>d.open);disclosures.forEach(d=>{d.open=open;});sync();});mount.addEventListener("toggle",sync,true);
 }
 for(const s of p.sections){let target=mount;
  if(s.kind==="title"){target=make("h4","native-source-title");mount.append(target);}
  else if(s.kind==="quotation")target=detail(mount,s.label,"quotation").c;
  else if(s.kind==="exposition"&&compact){const d=detail(mount,s.label,"exposition",author!=="matthew-henry"&&!disclosures.length);disclosures.push(d.d);target=d.c;}
  const copy=make(s.kind==="title"?"span":"div","copy native-copy");slice(copy,s.start,s.end);target.append(copy);
 }
 for(const [kind,label] of [["footnote","Footnotes"],["citation","Citation notes"]]){
  const ns=p.notes.filter(n=>n.kind===kind);if(!ns.length)continue;const group=detail(mount,label+" ("+ns.length+")","notes");
  for(const n of ns){const item=detail(group.c,"Note "+n.label,"note");targets.set(n,{group:group.d,item:item.d});const copy=make("div","copy native-copy");slice(copy,n.start,n.end,true);item.c.append(copy);}
 }
 unit.append(mount);return p;
}
root.SOTWNativeCommentary={plan,render,scopes,loadNavigation,validNavigation};
})(globalThis);
