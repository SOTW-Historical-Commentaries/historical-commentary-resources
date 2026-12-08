'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const baseline='6cf36613ec7929e477bc3aa7e25c61332bdf9470',checkpoint='494a255752885cbe81725a4395f52382afaa1068';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function run(){
const root=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||'gate-c-replay.json');
if(out===root||out.startsWith(root+path.sep))throw Error('output inside source');
const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();
if(git('rev-parse','HEAD')!==baseline||git('status','--porcelain','--untracked-files=no'))throw Error('dirty or wrong source checkout');
const dir=path.join(__dirname,'../pilot/v1'),raw=n=>fs.readFileSync(path.join(dir,n));
if(hash(raw('pilot-core.mjs'))!=='f7cd08fd0394b5f88dd922a89068e4f478fa80bdeaf3ff7171544e4db2742543'||hash(raw('pilot-evidence.json'))!=='689088b2c2527b8921b5feabe437c4589300c34936536f752cfef7e002915905')throw Error('pilot hash mismatch');
const {sha256,validatePlan,boundary,validBoundary}=await import('../pilot/v1/pilot-core.mjs');
const {extractHelpers,makeReader}=await import('../census-core.mjs');
const cache=new Map(),read=p=>{if(!cache.has(p)){const b=fs.readFileSync(path.join(root,p)),sha=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(sha!==git('rev-parse','HEAD:'+p))throw Error('working bytes differ from git '+p);cache.set(p,{content:b.toString('utf8'),sha})}return cache.get(p)};
const beta=read('mobile-bible-beta/index.html').content,sotw=read('mobile-bible-sotw/index.html').content,e=JSON.parse(raw('pilot-evidence.json')),s=JSON.parse(raw('pilot-spec.json'));
function replay(){
if(extractHelpers(beta)!==extractHelpers(sotw))throw Error("reader helpers differ");
const reader=makeReader(beta),results=[],saved=[],keys=new Set(),sectionIds=new Set();
if(e.plans.length!==19||s.length!==19)throw Error("case count");
for(const [i,p] of e.plans.entries()){const file=read(p.source_path),d=JSON.parse(file.content);if(file.sha!==p.source_blob_sha)throw Error("blob "+p.entry_id);
let row,source;
if(p.author==="jacob-lannom"){row=d.entries.find(x=>x.scopeKey===p.entry_id);if(!row||row.currentVersion!==p.source_version||row.scopeType!==p.scope_type||d.currentRevision!==p.collection_revision)throw Error("scope");source=row.commentary.trim()}else{row=d.entries.find(x=>x.entry_id===p.entry_id);if(!row||row.reader_visible===false||row.source_record_sha256!==p.source_record_sha256||JSON.stringify([row.passage_start,row.passage_end])!==JSON.stringify(p.source_scope))throw Error("source identity "+p.entry_id);const proj=JSON.parse(read("api/v3/navigation-coverage/v1/intro-projection/v1/"+p.source_scope[0].split(".")[0]+".json").content);source=reader.api.historicalProjectedVerse(d,row,proj).trim()}
validatePlan(source,p);if((source.match(/\S+/gu)||[]).length!==p.words)throw Error("words");
if(s[i].id!==p.entry_id||s[i].author!==p.author||s[i].path!==p.source_path)throw Error("spec identity");
const seg=s[i].segments;if(seg){if(seg.length!==p.sections.length)throw Error("segment count");for(const [j,a] of seg.entries()){const b=p.sections[j];if(boundary(source,a.anchor)!==b.start||a.label!==b.label||a.depth!==b.depth||a.kind!==b.kind||a.navigation!==b.navigation||a.original_marker!==b.original_marker||((a.parent===null?null:p.sections[a.parent]?.id)!==b.parent_section_id))throw Error("anchor "+p.entry_id+" "+j)}}else if(p.sections.length!==1||p.sections[0].navigation)throw Error("continuous/protected");
const key=p.author+"|"+p.entry_id;if(keys.has(key))throw Error("duplicate scope");keys.add(key);for(const b of p.sections){if(sectionIds.has(b.id))throw Error("duplicate global section");sectionIds.add(b.id)}
results.push({author:p.author,id:p.entry_id,reader_hash:sha256(source),blob:file.sha,record_hash:p.source_record_sha256,sections:p.sections.length});saved.push([source,p]);}
if(reader.warnings.length)throw Error(JSON.stringify(reader.warnings));
const [source,p]=saved[0];const reject=(name,fn)=>{try{fn();throw Error("NOT REJECTED")}catch(e){if(e.message==="NOT REJECTED")throw Error(name);return name}};
const negative=[reject("changed source byte",()=>validatePlan(source+"x",p)),...["overlap","gap","duplicate section id","modified slice hash","missing final section","truncated quote","unresolved parent"].map((name,i)=>reject(name,()=>{const q=JSON.parse(JSON.stringify(p));if(i===0)q.sections[1].start--;if(i===1)q.sections[1].start++;if(i===2)q.sections[1].id=q.sections[0].id;if(i===3)q.sections[0].slice_sha256="0";if(i===4)q.sections.pop();if(i===5)q.quote_ranges[0].end--;if(i===6)q.sections[1].parent_section_id="missing";validatePlan(source,q)})),reject("ambiguous anchor",()=>boundary("abc abc","abc")),reject("surrogate pair midpoint",()=>{if(!validBoundary("a😀b",2))throw Error("split")})];
return {cases:results.length,sections:sectionIds.size,negative,reader_helper_hash:sha256(extractHelpers(beta)),digest:sha256(JSON.stringify(results)),results};
}
const a=replay(),b=replay();if(JSON.stringify(a)!==JSON.stringify(b))throw Error('nonidentical replay');
if(a.digest!=='316cc4e7495f4830b786e9d821c5c164f29bcf12b1b4102182681212be4b4605')throw Error('digest mismatch');
const result=JSON.stringify({status:'PASS_REPLAY_TECHNICAL',baseline,checkpoint,...a},null,2)+'\n';
if(fs.existsSync(out)){if(fs.readFileSync(out,'utf8')!==result)throw Error('existing checkpoint differs');console.log('PASS identical restart');}else{fs.mkdirSync(path.dirname(out),{recursive:true});const tmp=out+'.tmp-'+process.pid;fs.writeFileSync(tmp,result,{flag:'wx'});fs.renameSync(tmp,out);console.log('PASS first replay');}
if(git('status','--porcelain','--untracked-files=no'))throw Error('source checkout changed');
}
run().catch(e=>{console.error(e);process.exitCode=1});
