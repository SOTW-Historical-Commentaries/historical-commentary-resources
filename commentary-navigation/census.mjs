// Read-only Gate A census. node census.mjs SOURCE OUTPUT representative|full
import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
import {extractHelpers,makeReader,scanChapter,jacobRows,summarize} from './census-core.mjs';
const root=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||'census-output'),mode=process.argv[4]||'representative';
const baseline='6cf36613ec7929e477bc3aa7e25c61332bdf9470';
if(!['representative','full'].includes(mode)||out===root||out.startsWith(root+path.sep))throw Error('Invalid mode or output inside source checkout');
const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8',maxBuffer:64*1024*1024}).trim();
if(git('rev-parse','HEAD')!==baseline||git('status','--porcelain','--untracked-files=no'))throw Error('Require clean pinned source checkout');
const read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p)),sha=b=>createHash('sha256').update(b).digest('hex');
const beta=read('mobile-bible-beta/index.html').toString('utf8'),sotw=read('mobile-bible-sotw/index.html').toString('utf8');
if(extractHelpers(beta)!==extractHelpers(sotw))throw Error('Reader brands differ');
const reader=makeReader(beta),m=json('api/v3/navigation-coverage/v1/manifest.json'),authors=Object.keys(json('api/v3/authors.json').authors);
const records=new Map(),sourceIdentities=new Map(),issues=[],dispositions=[],books=[],cases=[];
const add=r=>{const {text,...metadata}=r,h=sha(text),key=r.author+'|'+r.id,existing=records.get(key);
 const origin={path:r.path??null,index:r.index??null,scope:r.scope??null,covered_verses:r.covered_verses??[]};
 if(existing){if(existing.text_sha256!==h||existing.source_record_sha256!==r.source_record_sha256)issues.push({kind:'identity_collision',key,origin});else existing.origins.push(origin);return}
 const physical=r.source_record_sha256? r.author+'|'+r.source_record_sha256:null;
 if(physical){const other=sourceIdentities.get(physical);if(other&&other!==key)issues.push({kind:'shared_source_hash_distinct_ids',key,other,disposition:'retain both until source identity and coverage prove equivalence'});else sourceIdentities.set(physical,key)}
 records.set(key,{...metadata,text_sha256:h,origins:[origin]});
};
let files=0,bytes=0,indexes=0,routes=0,associations=0;
const bookSet=mode==='representative'?['EST','PSA','1KI','ROM']:Object.keys(m.chapter_snapshots);
for(const book of bookSet){const snapshot=m.chapter_snapshots[book],prefix='api/v3/snapshots/'+snapshot,projection=json('api/v3/navigation-coverage/v1/intro-projection/v1/'+book+'.json');
 const manifest=json(book==='GEN'?'api/v3/manifest.json':prefix+'/manifest.json'),row={book,original:0,visible:0,projected:0,routes:0,associations:0,chapter_files:0};
 const allChapters=fs.readdirSync(path.join(root,prefix,'index',book)).filter(x=>/^\d+\.json$/.test(x)).map(x=>Number(x.split('.')[0])).sort((a,b)=>a-b);
 if(mode==='full'&&Number.isInteger(manifest.counts.chapters)&&allChapters.length!==manifest.counts.chapters)issues.push({kind:'chapter_count_mismatch',book});
 const chapters=mode==='full'?allChapters:({EST:[9],PSA:[71,118], '1KI':[1],ROM:[8]})[book];
 for(const chapter of chapters){const index=json(prefix+'/index/'+book+'/'+chapter+'.json');indexes++;
 const selected=mode==='full'||book==='EST'?authors:book==='ROM'?['john-calvin']:['adam-clarke'];
 for(const author of selected){const p=prefix+'/authors/'+author+'/'+book+'/'+chapter+'.json',raw=read(p),data=JSON.parse(raw);files++;bytes+=raw.length;row.chapter_files++;
 const r=scanChapter({data,index,projection,reader,path:p,author,book,chapter,snapshot,hash:sha(raw)});
 issues.push(...r.issues);dispositions.push(...r.dispositions);row.original+=r.original;row.visible+=r.visible;row.projected+=r.records.length;row.routes+=r.routes;row.associations+=r.associations;routes+=r.routes;associations+=r.associations;
 if(mode==='representative'){const expected={ 'EST|9|matthew-henry':2,'EST|9|john-calvin':0,'EST|9|john-gill':29,'EST|9|adam-clarke':14,'EST|9|jamieson-fausset-brown':6,'EST|9|keil-delitzsch':19,'ROM|8|john-calvin':39};const key=[book,chapter,author].join('|');if(key in expected&&r.records.length!==expected[key])throw Error('Fixture count mismatch '+key);
 if(key==='EST|9|matthew-henry'&&(r.routes!==32||r.records[0]?.covered_verses.length!==19||r.records[1]?.covered_verses.length!==13))throw Error('Range dedup fixture failure');
 if((book==='PSA'&&chapter===71||book==='1KI'&&chapter===1)&&!r.records.some(x=>x.projection_override==='PARTITION_DUPLICATE_INTRO'&&x.text===data.entries[x.index].content_plain.slice(projection.reader_overrides[x.id].recovery.plain_end).trim()))throw Error('Partition fixture failure '+key);
 if(book==='PSA'&&chapter===118&&!r.dispositions.some(x=>x.status==='intro_only_verified'))throw Error('Intro-only fixture failure');
 cases.push({key,records:r.records.length,routes:r.routes,associations:r.associations,dispositions:r.dispositions.length,issues:r.issues.length});}
 for(const record of r.records)add(record);
 }}
 if(mode==='full'){for(const [field,actual] of [['original_entries',row.original],['reader_visible_entries',row.visible],['verse_author_routes',row.routes],['author_chapters',row.chapter_files]]){const expected=manifest.counts[field];if(Number.isInteger(expected)&&expected!==actual)issues.push({kind:'manifest_count_mismatch',book,field,expected,actual});else if(!Number.isInteger(expected)&&field==='reader_visible_entries')row.manifest_visible_not_reported=true}}
 books.push(row);
}
const jp='api/jacob-lannom/v1/current-commentary.json',jb=read(jp),j=JSON.parse(jb),jr=jacobRows(j);if(jr.length!==74||new Set(jr.map(r=>r.id)).size!==74||j.currentRevision!==9)throw Error('Pinned Jacob revision mismatch');for(const r of jr)add({...r,path:jp,chapter_sha256:sha(jb)});
if(mode==='full'&&(files!==7134||indexes!==1189||bytes!==743533850))issues.push({kind:'inventory_mismatch',files,indexes,bytes});
const issuesByKind={};for(const x of issues)issuesByKind[x.kind]=(issuesByKind[x.kind]||0)+1;
const dispositionsByStatus={};for(const x of dispositions)dispositionsByStatus[x.status]=(dispositionsByStatus[x.status]||0)+1;
const result={baseline,mode,status:issues.length?'REQUIRES_RECONCILIATION':'STRUCTURAL_CENSUS_NO_RECORDED_EXCEPTIONS',files,indexes,bytes,routes,associations,unique_reader_keys:records.size,summary:summarize([...records.values()]),issuesByKind,dispositionsByStatus,books,cases,reader_helpers_sha256:sha(extractHelpers(beta)),metrics_definition:'Trimmed exact reader variant; UTF-16 units, Unicode code points, whitespace words. Structural signals are not editorial judgments; no verified quote boundary or tokenizer count.',jacob_revision:j.currentRevision};
fs.mkdirSync(out,{recursive:true});for(const [name,value] of Object.entries({summary:result,exceptions:{issues,dispositions},records:[...records.values()]}))fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(value,null,2)+'\n');
const manifest={baseline,files:['summary.json','exceptions.json','records.json'].map(name=>{const b=fs.readFileSync(path.join(out,name));return {name,bytes:b.length,sha256:sha(b)}})};fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
if(git('status','--porcelain','--untracked-files=no'))throw Error('Source checkout changed');
console.log(JSON.stringify({mode,status:result.status,files,indexes,unique_reader_keys:records.size,issuesByKind,dispositionsByStatus}));
if(mode==='representative'&&issues.length)process.exitCode=2;
// Full mode produces exceptions for reconciliation; no automatic Gate A PASS.
