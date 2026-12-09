// Read-only cost preflight. No external dependencies, network, secrets or API submission.
import {readFileSync} from 'node:fs';
function offlineBudget(census,manifest){
 const fail=(x,msg)=>{if(!x)throw Error(msg)}, sum=(a)=>a.reduce((n,x)=>n+x,0);
 const integer=x=>Number.isSafeInteger(x)&&x>=0;
 const assumptions={sourceTokensPerWord:1.35,overhead:1100,outputTokens:[300,700,1500],standard:[.75,4.5],batch:[.375,2.25],reserve:.25};
 const calc=(entries,words)=>{fail(integer(entries)&&integer(words),"invalid census counts");const input=Math.ceil(words*assumptions.sourceTokensPerWord)+entries*assumptions.overhead;const cost=rate=>assumptions.outputTokens.map(o=>(input*rate[0]+entries*o*rate[1])/1e6);const batch=cost(assumptions.batch);return{entries,words,input,standard:cost(assumptions.standard),batch,batchHighWithReserve:batch[2]*1.25}};
 const scenarios={};
 for(const scenario of ["long_3000","medium_1500","all"]){
  const rows=Object.entries(census.per_author).map(([author,a])=>{const b=a.length_bands;fail(sum(Object.values(b))===a.entries,"length bands mismatch");fail(a.words_at_least3000_utf16<=a.words_at_least1500_utf16&&a.words_at_least1500_utf16<=a.words.total,"word bands mismatch");const [n,w]=scenario==="all"?[a.entries,a.words.total]:scenario==="long_3000"?[b.at_least3000,a.words_at_least3000_utf16]:[b.at_least3000+b.from1500_to2999,a.words_at_least1500_utf16];return{author,...calc(n,w)}});
  scenarios[scenario]={rows,total:calc(sum(rows.map(x=>x.entries)),sum(rows.map(x=>x.words)))};
 }
 fail(scenarios.all.total.entries===92016&&scenarios.all.total.words===31446572&&scenarios.long_3000.total.entries===15099,"pinned census mismatch");
 fail(manifest.status==="PREPARED_NOT_SUBMITTED"&&manifest.actual_inference===false,"not an untouched offline manifest");
 fail(manifest.requests===73&&manifest.records.length===73&&manifest.protected_skips.length===1&&manifest.all_sample_count===74,"sample mismatch");
 const records=new Map();
 for(const r of manifest.records){fail(!records.has(r.request_id),"duplicate request");fail(r.status==="PREPARED_NOT_SUBMITTED"&&r.prompt_sha256===manifest.prompt_sha256&&r.schema_sha256===manifest.schema_sha256,"request contract mismatch");for(const key of ["source_tokens","input_tokens","framing_reserve","planned_input","max_output_tokens"])fail(integer(r[key]),"invalid token counts");fail(r.planned_input===r.input_tokens+r.framing_reserve&&r.input_tokens>=r.source_tokens,"input arithmetic");records.set(r.request_id,r);}
 const seen=new Set(),shardIds=new Set();
 for(const s of manifest.shards){fail(!shardIds.has(s.shard_id),"duplicate shard");shardIds.add(s.shard_id);let budget=0;for(const id of s.requests){fail(records.has(id)&&!seen.has(id),"missing or duplicate shard request");seen.add(id);const r=records.get(id);budget+=r.planned_input+r.max_output_tokens;}fail(budget===s.budget_tokens&&budget<=64000,"shard budget mismatch");}
 fail(seen.size===records.size,"unsharded requests");
 for(const k of ["source_tokens","input_tokens","planned_input","max_output_tokens"])fail(sum(manifest.records.map(r=>r[k]))===manifest.totals[k],"manifest total mismatch");
 const {planned_input,max_output_tokens}=manifest.totals;
 const estimate=(rate)=>(planned_input*rate[0]+max_output_tokens*rate[1])/1e6;
 return {status:"OFFLINE_COST_PREFLIGHT_ONLY",actual_inference:false,submission_enabled:false,additional_spend_authorized:false,source_commit:manifest.source_commit,assumptions,scenarios,benchmark:{requests:records.size,shards:shardIds.size,standardMaxOutputEstimate:estimate(assumptions.standard),batchMaxOutputEstimate:estimate(assumptions.batch)},notes:["Length bands are cost scenarios, never an editorial eligibility rule.","All output estimates include assumed reasoning, but actual usage is unknown; no retries or review included.","Credit grants and available balances require owner-side verification; this tool cannot submit or charge."]};
}
function offlineTests(census,manifest){
 const report=offlineBudget(census,manifest);const negative=[];
 for(const [name,mutate] of [["duplicate request",m=>m.records[1].request_id=m.records[0].request_id],["wrong token total",m=>m.totals.planned_input++],["wrong shard budget",m=>m.shards[0].budget_tokens++],["duplicate shard request",m=>m.shards[0].requests.push(m.shards[0].requests[0])],["changed prompt",m=>m.records[0].prompt_sha256="wrong"],["submitted manifest",m=>m.actual_inference=true],["negative token cap",m=>m.records[0].max_output_tokens=-1]]){const m=JSON.parse(JSON.stringify(manifest));mutate(m);let rejected=false;try{offlineBudget(census,m)}catch(e){rejected=true;}if(!rejected)throw Error("negative test accepted: "+name);negative.push(name);}
 return{...report,negative_tests_rejected:negative};
}
const census=JSON.parse(readFileSync(new URL('../checkpoints/gate-a-results.json',import.meta.url),'utf8'));
const manifest=JSON.parse(readFileSync(new URL('./semantic/v1/manifest.json',import.meta.url),'utf8'));
console.log(JSON.stringify(offlineTests(census,manifest),null,2));
