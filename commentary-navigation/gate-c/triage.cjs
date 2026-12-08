'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function main(){
 const [source,out]=process.argv.slice(2);if(!source||!out)throw Error('Usage: node triage.cjs PINNED_SOURCE OUTPUT_DIR');
 const root=path.resolve(source),dest=path.resolve(out);if(dest===root||dest.startsWith(root+path.sep))throw Error('Output must be outside source');
 const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();
 const {runAuthor,PIN}=await import('./triage-core.mjs');const {makeReader,extractHelpers}=await import('../census-core.mjs');const {sha256}=await import('../pilot/v1/pilot-core.mjs');
 if(git('rev-parse','HEAD')!==PIN||git('status','--porcelain','--untracked-files=no'))throw Error('Require clean pinned source');
 const read=p=>{const b=fs.readFileSync(path.join(root,p));const sha=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(sha!==git('rev-parse','HEAD:'+p))throw Error('Source bytes mismatch '+p);return b.toString('utf8')};
 const beta=read('mobile-bible-beta/index.html'),sotw=read('mobile-bible-sotw/index.html');if(extractHelpers(beta)!==extractHelpers(sotw))throw Error('Reader helper mismatch');
 const manifest=JSON.parse(read('api/v3/navigation-coverage/v1/manifest.json')),ev=JSON.parse(fs.readFileSync(path.join(__dirname,'hosted-replay-evidence.json'))),expected=JSON.parse(fs.readFileSync(path.join(__dirname,'triage-summary-v1.json')));
 fs.mkdirSync(dest,{recursive:true});let count=0;const output=[];
 for(const [author,ids] of Object.entries(ev.heldout_ids)){
 const r=await runAuthor({author,ids,load:read,manifest,makeReader,readerHtml:beta,sha:sha256}),s=JSON.stringify(r,null,2)+'\n',h=hash(s),p=path.join(dest,author+'.json');if(h!==expected.author_blobs[author][1])throw Error('Expected output differs '+author);
 if(fs.existsSync(p)){if(hash(fs.readFileSync(p))!==h)throw Error('Existing result differs '+author)}else{const temp=p+'.tmp-'+process.pid;fs.writeFileSync(temp,s,{flag:'wx'});fs.renameSync(temp,p)}count+=r.count;output.push({author,sha256:h,count:r.count});}
 if(count!==74||git('status','--porcelain','--untracked-files=no'))throw Error('Final verification failed');
 const text=JSON.stringify({status:'PASS_C2_REPLAY',count,output},null,2)+'\n',p=path.join(dest,'manifest.json');if(fs.existsSync(p)){if(fs.readFileSync(p,'utf8')!==text)throw Error('Existing manifest differs')}else{const tmp=p+'.tmp-'+process.pid;fs.writeFileSync(tmp,text,{flag:'wx'});fs.renameSync(tmp,p)}console.log('PASS 74 deterministic records');
}
main().catch(e=>{console.error(e);process.exitCode=1});
