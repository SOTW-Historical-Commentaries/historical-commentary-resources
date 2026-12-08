// Draft structural census, not yet run against the complete corpus.
// node census.mjs /path/to/clean-pinned-checkout > /outside/checkout/census.json
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import {execFileSync} from 'node:child_process'; import {createHash} from 'node:crypto';
const root=path.resolve(process.argv[2]||'.'), baseline='6cf36613ec7929e477bc3aa7e25c61332bdf9470';
const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();
if(git('rev-parse','HEAD')!==baseline||git('status','--porcelain','--untracked-files=no'))throw Error('Require clean pinned source checkout');
const read=p=>fs.readFileSync(path.join(root,p)), json=p=>JSON.parse(read(p)), sha=b=>createHash('sha256').update(b).digest('hex');
const html=read('mobile-bible-beta/index.html').toString('utf8');
const take=(a,b)=>{let i=html.indexOf('function '+a+'('),j=html.indexOf('function '+b+'(',i+1);if(i<0||j<=i)throw Error('Reader helper not found '+a);return html.slice(i,j);};
const ctx=vm.createContext({console:{warn:(...a)=>{throw Error(a.join(' '));}},DOMParser:class{parseFromString(){throw Error('DOM fallback requires browser parity');}}});
vm.runInContext(take('stripOsis','voiceCard')+'\n'+take('historicalProjectionNorm','historicalLoadProjection')+'\n'+take('historicalOriginalSection','historicalProjectedParts'),ctx);
const issues=[], records=new Map(), groups={}, books=[];
const add=(author,id,text,meta)=>{const s=text.trim();if(!s)return;const key=author+'|'+id,h=sha(s);if(records.has(key)){const r=records.get(key);if(r.text_sha256!==h||r.source_record_sha256!==meta.source_record_sha256)issues.push({kind:'identity_collision',key,path:meta.path});else r.route_count+=meta.route_count;return;}const r={author,id,...meta,text_sha256:h,utf16:s.length,codepoints:[...s].length,words:(s.match(/\S+/gu)||[]).length,numbered_candidate:/(?:^|\s)(?:[IVXLCDM]{1,6}|\d{1,3})\.\s/u.test(s),paragraphs:s.split(/\n\s*\n/u).length};records.set(key,r);(groups[author]??=[]).push(r);};
let files=0,bytes=0,indexes=0,routes=0;
const m=json('api/v3/navigation-coverage/v1/manifest.json'),authors=Object.keys(json('api/v3/authors.json').authors);
for(const [book,snapshot] of Object.entries(m.chapter_snapshots)){
 const prefix='api/v3/snapshots/'+snapshot, projection=json('api/v3/navigation-coverage/v1/intro-projection/v1/'+book+'.json');
 const chapters=json(book==='GEN'?'api/v3/manifest.json':prefix+'/manifest.json').counts.chapters;
 const row={book,chapters,original:0,visible:0,projected:0,routes:0};
 for(let ch=1;ch<=chapters;ch++){
  const idx=json(prefix+'/index/'+book+'/'+ch+'.json');indexes++;
  if(idx.canonical_chapter!==book+'.'+ch||idx.snapshot_id!==snapshot)throw Error('Bad index identity');
  for(const author of authors){
   const p=prefix+'/authors/'+author+'/'+book+'/'+ch+'.json',raw=read(p),d=JSON.parse(raw),hash=sha(raw);files++;bytes+=raw.length;
   if(d.author_id!==author||d.canonical_chapter!==book+'.'+ch||d.snapshot_id!==snapshot)throw Error('Bad chapter identity '+p);
   const counts=new Map();
   for(const [verse,ar] of Object.entries(idx.verse_routes||{})){const list=ar[author]||[];if(list.length){routes++;row.routes++;}for(const i of list){if(!Number.isInteger(i)||!d.entries[i]){issues.push({kind:'invalid_index',path:p,verse,i});continue;}counts.set(i,(counts.get(i)||0)+1);}}
   row.original+=d.entries.length;
   for(const [i,e] of d.entries.entries()){
    if(e.reader_visible===false)continue;row.visible++;
    if(!counts.has(i)){issues.push({kind:'visible_unrouted',path:p,id:e.entry_id});continue;}
    if(!e.entry_id||!e.source_record_sha256){issues.push({kind:'missing_identity',path:p,i});continue;}
    let t;try{t=ctx.historicalProjectedVerse(d,e,projection);}catch(err){issues.push({kind:'text_variant_requires_verification',path:p,id:e.entry_id,error:String(err)});continue;}
    if(typeof t!=='string'||!t.trim())continue;row.projected++;
    add(author,e.entry_id,t,{path:p,chapter_sha256:hash,source_record_sha256:e.source_record_sha256,scope:[e.passage_start,e.passage_end],route_count:counts.get(i),title_candidate:/<title\b/i.test(e.content_osis||''),superscript_candidate:/<hi\b[^>]*type=["']super/i.test(e.content_osis||''),projection_override:!!projection.reader_overrides?.[e.entry_id]});
   }
  }
 }
 books.push(row);
}
const jp='api/jacob-lannom/v1/current-commentary.json',jb=read(jp),j=JSON.parse(jb);
for(const e of j.entries){if(typeof e.commentary!=='string'||!e.scopeKey){issues.push({kind:'jacob_bad_scope'});continue;}add('jacob-lannom',e.scopeKey,e.commentary,{path:jp,chapter_sha256:sha(jb),source_record_sha256:null,scope:e.scopeKey,scope_type:e.scopeType,version:e.currentVersion,route_count:0});}
const summary=Object.fromEntries(Object.entries(groups).map(([a,rs])=>{const dist=k=>{const x=rs.map(r=>r[k]).sort((a,b)=>a-b),q=p=>x[Math.floor((x.length-1)*p)]??null;return{total:x.reduce((a,b)=>a+b,0),min:q(0),p25:q(.25),median:q(.5),p75:q(.75),p90:q(.9),p99:q(.99),max:q(1)};};return[a,{entries:rs.length,utf16:dist('utf16'),words:dist('words'),under500:rs.filter(r=>r.utf16<500).length,over3000:rs.filter(r=>r.utf16>=3000).length,numbered_candidates:rs.filter(r=>r.numbered_candidate).length,title_candidates:rs.filter(r=>r.title_candidate).length,superscript_candidates:rs.filter(r=>r.superscript_candidate).length}];}));
if(files!==7134||bytes!==743533850||indexes!==1189)issues.push({kind:'inventory_mismatch',files,bytes,indexes});
process.stdout.write(JSON.stringify({baseline,status:issues.length?'REQUIRES_RECONCILIATION':'STRUCTURAL_CENSUS_ONLY',files,bytes,indexes,routes,books,summary,issues,records:[...records.values()]},null,2)+'\n');
// Candidate signals only. No verified quote boundaries, actual model tokens or editorial decisions.
