'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
async function main(){const {review}=await import('./review-core.mjs'),{sha256,validatePlan,boundary,validBoundary}=await import('../pilot/v1/pilot-core.mjs');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8'),summary=JSON.parse(read('triage-summary-v1.json')),spec=JSON.parse(read('c3-draft-spec-v1.json'));
const authors=Object.keys(summary.author_blobs).sort(),all=[];for(const a of authors){const s=read('triage/v1/'+a+'.json');if(sha256(s)!==summary.author_blobs[a][1])throw Error('triage hash mismatch');all.push(...JSON.parse(s).records)}
const r=review(all,spec,sha256,validatePlan,boundary,validBoundary),content=JSON.stringify(r,null,2)+'\n';if(content!==read('c3-assistant-review-v1.json'))throw Error('review replay mismatch');console.log('PASS identical C3 draft replay, independent review pending');}
main().catch(e=>{console.error(e);process.exitCode=1});
