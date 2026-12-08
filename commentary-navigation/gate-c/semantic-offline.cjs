'use strict';
// Offline only. No network, model calls, secrets, automatic retries, or production writes.
// Usage: node semantic-offline.cjs prepare SOURCE VOCAB OUT
//        node semantic-offline.cjs ingest SOURCE VOCAB OUT RESULTS_JSONL
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const need=(x,m)=>{if(!x)throw Error(m)};
const json=x=>JSON.parse(fs.readFileSync(x,'utf8'));
const here=__dirname;
function writeStable(p,s){fs.mkdirSync(path.dirname(p),{recursive:true});if(fs.existsSync(p)){need(!fs.lstatSync(p).isSymbolicLink(),'symlink output');need(fs.readFileSync(p,'utf8')===s,'existing output differs '+p);return}const tmp=p+'.tmp-'+process.pid;fs.writeFileSync(tmp,s,{flag:'wx',mode:0o600});fs.renameSync(tmp,p)}
async function main(){
 const [mode,source,vocabPath,out,resultPath]=process.argv.slice(2);need(['prepare','ingest'].includes(mode)&&source&&vocabPath&&out&&(mode!=='ingest'||resultPath),'usage: prepare SOURCE VOCAB OUT | ingest SOURCE VOCAB OUT RESULTS_JSONL');
 const root=fs.realpathSync(source),tools=fs.realpathSync(path.join(here,'..','..')),dest=path.resolve(out);need(dest!==root&&!dest.startsWith(root+path.sep)&&dest!==tools&&!dest.startsWith(tools+path.sep),'output must be outside both checkouts');
 fs.mkdirSync(dest,{recursive:true,mode:0o700});need(fs.realpathSync(dest)===dest,'symlink output path unsupported');const lock=path.join(dest,'.offline-lock');const fd=fs.openSync(lock,'wx',0o600);
 try {
 const {PIN,VERSION,MODEL,prepare,resolveRecord,shard,validateDraft}=await import('./semantic-core.mjs'),{sha256,tokenizer}=await import('../pilot/v1/pilot-core.mjs'),{makeReader,extractHelpers}=await import('../census-core.mjs');
 const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();
 need(git('rev-parse','HEAD')===PIN&&!git('status','--porcelain','--untracked-files=no'),'wrong/dirty source checkout');
 const manifest=json(path.join(here,'semantic/v1/manifest.json'));need(manifest.version===VERSION&&manifest.model===MODEL&&manifest.source_commit===PIN&&manifest.status==='PREPARED_NOT_SUBMITTED','manifest identity');
 const vb=fs.readFileSync(vocabPath);need(hash(vb)===manifest.tokenizer_sha256,'vocabulary hash mismatch');const tok=tokenizer(vb.toString('utf8'));
 const known=json(path.join(here,'../pilot/v1/pilot-review.json')).tokenizer?.test_vectors||[];for(const v of known)need(JSON.stringify(tok.encode(v.text))===JSON.stringify(v.ids),'tokenizer vector mismatch');
 const rawCache=new Map(),read=p=>{need(!path.isAbsolute(p)&&!p.split('/').includes('..'),'unsafe input path');if(!rawCache.has(p)){const b=fs.readFileSync(path.join(root,p));const blob=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');need(blob===git('rev-parse','HEAD:'+p),'source blob mismatch '+p);rawCache.set(p,b.toString('utf8'))}return rawCache.get(p)};
 const beta=read('mobile-bible-beta/index.html'),sotw=read('mobile-bible-sotw/index.html');need(extractHelpers(beta)===extractHelpers(sotw),'reader helper parity');const reader=makeReader(beta);
 const triageSummary=json(path.join(here,'triage-summary-v1.json')),rows=[];
 for(const [author,[,expected]] of Object.entries(triageSummary.author_blobs)){const s=fs.readFileSync(path.join(here,'triage/v1',author+'.json'),'utf8');need(hash(s)===expected,'triage blob mismatch '+author);rows.push(...JSON.parse(s).records)}
 const map=new Map(rows.map(r=>[r.author+'|'+r.id,r]));need(map.size===74&&rows.length===74,'sample identities');
 const prepared=new Map(),protectedRows=[];
 for(const r of rows){let projection=null;if(r.author!=='jacob-lannom'){const book=r.scope[0].split('.')[0];projection=JSON.parse(read('api/v3/navigation-coverage/v1/intro-projection/v1/'+book+'.json'))}
 const text=resolveRecord({r,raw:read(r.path),projection,reader,sha:sha256}),p=prepare(r,text,sha256,tok.count);
 if(p.skip){protectedRows.push(p);continue}
 const expected=manifest.records.find(x=>x.author===r.author&&x.id===r.id);need(expected&&JSON.stringify(expected)===JSON.stringify(p.meta),'prepared metadata differs '+r.id);need(!prepared.has(p.meta.request_id),'duplicate request');prepared.set(p.meta.request_id,{r,text,...p});
 }
 need(prepared.size===manifest.requests&&protectedRows.length===1&&JSON.stringify(protectedRows)===JSON.stringify(manifest.protected_skips),'request conservation');
 const ordered=manifest.records.map(x=>prepared.get(x.request_id));need(ordered.every(Boolean)&&JSON.stringify(shard(ordered.map(x=>x.meta)))===JSON.stringify(manifest.shards),'shard replay differs');
 const fileHashes=[];
 for(const s of manifest.shards){const lines=s.requests.map(id=>JSON.stringify(prepared.get(id).line)).join('\n')+'\n';const name=s.shard_id+'.jsonl';writeStable(path.join(dest,'requests',name),lines);fileHashes.push({name,bytes:Buffer.byteLength(lines),sha256:hash(lines),requests:s.requests.length})}
 const queue={status:'PREPARED_NOT_SUBMITTED',model:MODEL,version:VERSION,source_commit:PIN,manifest_sha256:hash(fs.readFileSync(path.join(here,'semantic/v1/manifest.json'))),requests:prepared.size,protected:protectedRows.length,files:fileHashes};writeStable(path.join(dest,'queue.json'),JSON.stringify(queue,null,2)+'\n');
 if(mode==='ingest'){
 const bytes=fs.readFileSync(resultPath),batchHash=hash(bytes),lines=bytes.toString('utf8').split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x)),seen=new Set(),results=[];
 for(const line of lines){const id=line.custom_id;need(typeof id==='string'&&prepared.has(id)&&!seen.has(id),'unknown/duplicate result id');seen.add(id);const p=prepared.get(id),rawHash=hash(JSON.stringify(line));let status,reason,plan=null,usage=null,responseId=null;
 try{const res=line.response;need(!line.error&&res?.status_code===200&&res.body?.status==='completed','provider response incomplete/error');const b=res.body;need(b.model===MODEL,'provider model snapshot mismatch');responseId=b.id;const u=b.usage;need(u&&Number.isInteger(u.input_tokens)&&u.input_tokens>=0&&Number.isInteger(u.output_tokens)&&u.output_tokens>=0,'provider usage unavailable');usage={input_tokens:u.input_tokens,output_tokens:u.output_tokens,reasoning_tokens:u.output_tokens_details?.reasoning_tokens??null,cached_input_tokens:u.input_tokens_details?.cached_tokens??null};
 const parts=(b.output||[]).filter(x=>x.type==='message').flatMap(x=>x.content||[]);need(parts.length===1&&parts[0].type==='output_text'&&typeof parts[0].text==='string','refusal or unsupported response shape');const value=JSON.parse(parts[0].text);plan=validateDraft(p.r,p.text,p.meta,value,sha256);status='VALIDATED_DRAFT_PENDING_INDEPENDENT_REVIEW';reason=null;
 }catch(e){status='QUARANTINED_NO_AUTO_RETRY';reason=String(e.message||e).slice(0,500)}
 const result={request_id:id,request_sha256:p.meta.request_sha256,response_sha256:rawHash,response_id:responseId,status,reason,usage,plan};writeStable(path.join(dest,'results',id+'.json'),JSON.stringify(result,null,2)+'\n');results.push({request_id:id,status,response_sha256:rawHash,usage});
 }
 const report={status:'INGESTED_NOT_ACCEPTED',batch_sha256:batchHash,received:results.length,validated:results.filter(x=>x.status==='VALIDATED_DRAFT_PENDING_INDEPENDENT_REVIEW').length,quarantined:results.filter(x=>x.status==='QUARANTINED_NO_AUTO_RETRY').length,results,independent_acceptance:false};writeStable(path.join(dest,'ingest',batchHash+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
 }
 need(!git('status','--porcelain','--untracked-files=no'),'source checkout changed');console.log(JSON.stringify(queue));
 }finally{fs.closeSync(fd);fs.unlinkSync(lock)}
}
main().catch(e=>{console.error(e);process.exitCode=1});
