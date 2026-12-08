'use strict';
// Synthetic provider envelopes for exercising ingest only. NOT inference telemetry.
const fs=require('node:fs'),path=require('node:path');const dir=__dirname;
const m=JSON.parse(fs.readFileSync(path.join(dir,'semantic/v1/manifest.json'))),old=JSON.parse(fs.readFileSync(path.join(dir,'c3-assistant-review-v1.json'))),spec=JSON.parse(fs.readFileSync(path.join(dir,'c3-draft-spec-v1.json')));
const p=old.plans[0],r=m.records.find(x=>x.author===p.author&&x.id===p.entry_id),a=spec.nav[r.id],q=m.records.find(x=>x.request_id!==r.request_id);
const value={request_id:r.request_id,reader_text_sha256:r.reader_text_sha256,disposition:'NAVIGATION',reason:'SYNTHETIC replay of already saved assistant draft; not inference.',segments:p.sections.map((s,i)=>({start_quote:a[i][0],label:s.label,kind:s.kind,navigation:s.navigation,original_marker:s.original_marker,depth:s.depth,parent_index:s.parent_section_id===null?null:p.sections.findIndex(t=>t.id===s.parent_section_id)}))};
const line=(rec,body)=>({custom_id:rec.request_id,response:{status_code:200,body:{id:'synthetic-fixture-'+rec.request_id,model:m.model,status:'completed',usage:{input_tokens:0,output_tokens:0,output_tokens_details:{reasoning_tokens:0}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(body)}]}]}}});
const lines=[line(r,value),line(q,{...value,request_id:q.request_id,reader_text_sha256:'invalid'})].map(x=>JSON.stringify(x)).join('\n')+'\n';
fs.writeFileSync(process.argv[2],lines,{flag:'wx'});
