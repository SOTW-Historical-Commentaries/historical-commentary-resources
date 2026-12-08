// Gate C2 frozen deterministic routing v1. No editorial labels or quote suppression.
const VERSION="c2-author-signals-v1";
const limits={"matthew-henry":650,"john-calvin":1250,"john-gill":850,"adam-clarke":900,"jamieson-fausset-brown":800,"keil-delitzsch":1400,"jacob-lannom":800};
const expected={"adam-clarke":"3d7e9599baa936699cc0206ae478f6b19dcec4ce423d0b4f81d327afa2899aac","jacob-lannom":"efcce7236a2cb6d2142538eaa560c1f44e532d7fceb3212e03bf86e208e07bfe","jamieson-fausset-brown":"7a44ae24477524719c56242782c938e787da1aa4d86096d3b5538af0379a22f2","john-calvin":"d57a1960aa6fb88ef2218dec8c75f40f26d74a3635fea747a742b9f704970a84","john-gill":"1e8c4eb1e723bf90dd47ccf0a9f613f9c065e6e49d4c340ab7b46afe4cda8758","keil-delitzsch":"4a2f9fcbbb3f63d94596e23b9184ed7fb5109e0d023e0d2a6ab42a1b895cbe74","matthew-henry":"e3412b5dceba2edcdb2d80a85521b1b015ccc390564a9e867cd7d1c2864c3c43"};
const PIN="6cf36613ec7929e477bc3aa7e25c61332bdf9470";
function need(b,m){if(!b)throw Error(m)}
function boundary(s,i){return i===0||i===s.length||!(s.charCodeAt(i)>=0xdc00&&s.charCodeAt(i)<=0xdfff&&s.charCodeAt(i-1)>=0xd800&&s.charCodeAt(i-1)<=0xdbff)}
function safe(s,i){return boundary(s,i)?i:i-1}
function digestRow(r){return [r.id,r.file_sha256,r.record_sha256,r.text_sha256,r.utf16,r.words,r.scope_type,r.version,r.projection_override]}
function chunks(s,sha,cap=6000,context=600){let out=[],start=0;while(start<s.length){let end=Math.min(s.length,start+cap);if(end<s.length){let p=s.lastIndexOf("\n\n",end);if(p>start+cap*.6)end=p+2;else{p=s.lastIndexOf(" ",end);if(p>start+cap*.6)end=p+1}}end=safe(s,end);need(end>start,"zero chunk");let a=safe(s,Math.max(0,start-context)),b=safe(s,Math.min(s.length,end+context));out.push({start,end,sha256:sha(s.slice(start,end)),context_start:a,context_end:b,context_sha256:sha(s.slice(a,b))});start=end}need(out.map(x=>s.slice(x.start,x.end)).join("")===s,"transport reconstruction");need(out.every((x,i)=>boundary(s,x.start)&&boundary(s,x.end)&&x.start===(i?out[i-1].end:0)&&x.context_start<=x.start&&x.context_end>=x.end),"transport boundary");return out}
function analyze({author,id,text,markup,scope,scopeType,version,override,fileHash,recordHash,path,source,sha}){
 need(author in limits,"unknown author");need(typeof text==="string"&&text.trim()===text&&text.length>0,"empty/untrimmed source");
 const marks=[];for(const m of text.matchAll(/(?:^|[\s])((?:[IVXLCDM]{1,6}\.|\(\d{1,2}\.?\)|\[\d{1,2}\.?\]|\d{1,2}\.))(?=\s)/gu)){let start=m.index+m[0].length-m[1].length;marks.push({start,marker:m[1],kind:"text_marker_candidate"})}
 const paragraphs=[0,...Array.from(text.matchAll(/\n\s*\n/g),m=>m.index+m[0].length)].filter(i=>i<text.length);
 const substantive=paragraphs.filter((a,i)=>(text.slice(a,paragraphs[i+1]??text.length).match(/\S+/gu)||[]).length>=35).length;
 const tags={title:(markup.match(/<title\b/gi)||[]).length,note:(markup.match(/<note\b/gi)||[]).length,super:(markup.match(/<hi\b[^>]*type=["']super["']/gi)||[]).length,italic:(markup.match(/<hi\b[^>]*type=["']italic["']/gi)||[]).length,paragraph:(markup.match(/<div\b[^>]*type=["']x-p["']/gi)||[]).length};
 const numberedSupers=[...markup.matchAll(/<hi\b[^>]*type=["']super["'][^>]*>\s*(\d+)\s*<\/hi>/gi)].map(m=>Number(m[1]));
 const leadingNumber=/^\d{1,3}\s+\S/u.test(text),quoteCandidate=numberedSupers.length>=2&&numberedSupers.some((n,i)=>i>0&&n===numberedSupers[i-1]+1);
 const reasons=[];if(text.length>=limits[author])reasons.push("author_length_review");if(substantive>=2)reasons.push("multiple_substantive_paragraphs");if(marks.length>=2)reasons.push("numbered_argument_or_reference_review");if(tags.title||tags.note)reasons.push("title_or_apparatus_review");if(quoteCandidate||leadingNumber)reasons.push("numbered_scripture_or_source_review");if(override)reasons.push("projection_override_review");
 const protectedScope=author==="jacob-lannom"&&["BOOK_OVERVIEW","CHAPTER_INTRODUCTION"].includes(scopeType);
 const disposition=protectedScope?"PROTECTED":reasons.length?"CANDIDATE":"CONTINUOUS_PROVISIONAL";
 const offsets=[...new Set([...paragraphs,...marks.map(m=>m.start)])].sort((a,b)=>a-b);
 const anchors=offsets.map(start=>({start,preview:text.slice(start,safe(text,Math.min(text.length,start+110))),sha256:sha(text.slice(start,safe(text,Math.min(text.length,start+110))))}));
 const transport=text.length>12000?chunks(text,sha):[];
 const rights=author==="jacob-lannom"?{status:"existing_public_current_collection",release:"not_authorized"}:{status:"existing_reader_visible_source",license:source?.distribution_license??source?.license??source?.rights??null,release:"not_authorized"};
 return {author,id,path,scope,scope_type:scopeType??null,version:version??null,file_sha256:fileHash,record_sha256:recordHash??null,text_sha256:sha(text),utf16:text.length,words:(text.match(/\S+/gu)||[]).length,projection_override:override??null,disposition,reasons,source_flags:{tags,numberedSupers,leadingNumber,quoteCandidate,paragraphs:paragraphs.length,substantive_paragraphs:substantive,markers:marks,rights},anchors,transport,review_text:text.length<=1600?text:null,review_status:"NOT_INDEPENDENTLY_ADJUDICATED",quote_status:quoteCandidate||leadingNumber?"UNVERIFIED_KEEP_INLINE":"NO_AUTOMATIC_QUOTE_CLASSIFICATION"};
}
async function runAuthor({author,ids,load,manifest,makeReader,readerHtml,sha}){
 const reader=makeReader(readerHtml);let records=[];const cached=new Map();
 async function read(p){if(!cached.has(p)){let raw=await load(p);cached.set(p,{raw,data:JSON.parse(raw),hash:sha(raw)})}return cached.get(p)}
 for(const id of ids){let p,d,e,text,markup="",scope=null,scopeType=null,version=null,override=null,recordHash=null;
 if(author==="jacob-lannom"){p="api/jacob-lannom/v1/current-commentary.json";d=await read(p);need(d.data.authorId===author&&d.data.currentRevision===9,"Lannom identity");e=d.data.entries.find(x=>x.scopeKey===id);need(e,"Lannom entry missing");text=e.commentary.trim();scope=id;scopeType=e.scopeType;version=e.currentVersion}
 else{const m=id.split(":")[2].match(/^([A-Z0-9]+)\.(\d+)\./);need(m,"invalid id");const book=m[1],ch=m[2],snap=manifest.chapter_snapshots[book];need(snap,"snapshot unavailable");p="api/v3/snapshots/"+snap+"/authors/"+author+"/"+book+"/"+ch+".json";d=await read(p);need(d.data.author_id===author&&d.data.canonical_chapter===book+"."+ch&&d.data.snapshot_id===snap,"chapter identity");e=d.data.entries.find(x=>x.entry_id===id);need(e&&e.reader_visible!==false&&e.source_record_sha256,"entry identity/visibility");let proj=null;if(id==="sword:clarke:SNG.4.1-1:22:81013:2961"){proj=(await read("api/v3/navigation-coverage/v1/intro-projection/v1/SNG.json")).data;override=proj.reader_overrides[id]?.recovery?.reader_action;need(override==="PARTITION_DUPLICATE_INTRO","projection override mismatch")}
 text=reader.api.historicalProjectedVerse(d.data,e,proj).trim();recordHash=e.source_record_sha256;scope=[e.passage_start,e.passage_end];markup=e.reader_content_osis??e.content_osis??"";need(typeof markup==="string","unexpected markup");}
 records.push(analyze({author,id,text,markup,scope,scopeType,version,override,fileHash:d.hash,recordHash,path:p,source:d.data.source,sha}));}
 need(reader.warnings.length===0,"reader fallback");need(sha(JSON.stringify(records.map(digestRow)))===expected[author],"frozen sample identity digest mismatch "+author);
 return {version:VERSION,source:PIN,author,identity_digest:expected[author],count:records.length,records};
}
export {VERSION,limits,expected,PIN,analyze,runAuthor,chunks,digestRow};
