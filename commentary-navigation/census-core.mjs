function extractHelpers(html){const take=(a,b)=>{let i=html.indexOf('function '+a+'('),j=html.indexOf('function '+b+'(',i+1);if(i<0||j<=i)throw Error('Reader helper not found '+a);return html.slice(i,j)};return take('stripOsis','voiceCard')+'\n'+take('historicalProjectionNorm','historicalLoadProjection')+'\n'+take('historicalOriginalSection','historicalProjectedParts')}

function makeReader(html){const warnings=[];const parser=class{parseFromString(){throw Error('DOM fallback requires actual browser parity')}};const evaluate=new Function('console','DOMParser',extractHelpers(html)+'\nreturn {content,historicalProjectedVerse,historicalRecoveredCopy};');const api=evaluate({warn:(...a)=>warnings.push(a.join(' '))},parser);return {api,warnings}}

function scanChapter({data:d,index:idx,projection,reader,path,author,book,chapter,snapshot,hash=null}){
 if(d.author_id!==author||d.canonical_chapter!==book+'.'+chapter||d.snapshot_id!==snapshot||idx.canonical_chapter!==book+'.'+chapter||idx.snapshot_id!==snapshot||projection.book_id!==book||!Array.isArray(d.entries)||!idx.verse_routes)throw Error('Source identity/shape mismatch: '+path);
 const records=[], dispositions=[], issues=[], counts=new Map();let routes=0,associations=0;
 const emit=(kind,details)=>issues.push({kind,path,...details});
 const indexAuthor=idx.authors?.find(x=>x.author_id===author);
 if(!indexAuthor)emit('index_author_missing',{});else {
 if(indexAuthor.path?.replace(/^\//,'')!==path)emit('index_path_mismatch',{actual:indexAuthor.path});
 if(Number.isInteger(indexAuthor.total_original_entries)&&indexAuthor.total_original_entries!==d.entries.length)emit('index_original_count_mismatch',{expected:indexAuthor.total_original_entries,actual:d.entries.length});
 }
 for(const [verse,ar] of Object.entries(idx.verse_routes)){
 const list=ar[author]??[];if(!Array.isArray(list)){emit('invalid_route_array',{verse});continue}
 if(list.length)routes++;
 if(new Set(list).size!==list.length)emit('duplicate_index_in_verse',{verse});
 for(const i of new Set(list)){if(!Number.isInteger(i)||!d.entries[i]){emit('invalid_index',{verse,i});continue}associations++;if(!counts.has(i))counts.set(i,[]);counts.get(i).push(Number(verse))}
 }
 let visible=0;
 for(const [i,e] of d.entries.entries()){
 const covered=counts.get(i)||[],override=projection.reader_overrides?.[e.entry_id];const row={path,author,id:e.entry_id??null,index:i,covered_verses:covered,scope:[e.passage_start??null,e.passage_end??null]};
 if(e.reader_visible===false){dispositions.push({...row,status:'source_hidden'});continue}
 visible++;
 if(!covered.length){dispositions.push({...row,status:'visible_unrouted'});emit('visible_unrouted',{id:e.entry_id,index:i});continue}
 if(!e.entry_id||!e.source_record_sha256){dispositions.push({...row,status:'missing_identity'});emit('missing_identity',{index:i});continue}
 const prior=reader.warnings.length;let raw;
 try{raw=reader.api.historicalProjectedVerse(d,e,projection)}catch(err){dispositions.push({...row,status:'reader_text_unresolved'});emit('reader_text_unresolved',{id:e.entry_id,error:String(err)});continue}
 if(reader.warnings.length!==prior)emit('projection_fallback',{id:e.entry_id,warning:reader.warnings.at(-1)});
 const text=typeof raw==='string'?raw.trim():'';
 if(!text){const provenIntro=override?.recovery?.reader_action==='INTRO_ONLY_NO_VERSE_1'&&reader.warnings.length===prior;dispositions.push({...row,status:provenIntro?'intro_only_verified':'empty_reader_text'});if(!provenIntro)emit('empty_reader_text',{id:e.entry_id});continue}
 const markup=e.reader_content_osis??e.content_osis??'';
 const scopeSpan=Number.isInteger(e.start_verse)&&Number.isInteger(e.end_verse)?e.end_verse-e.start_verse+1:null;
 records.push({...row,chapter_sha256:hash,source_record_sha256:e.source_record_sha256,text,utf16:text.length,codepoints:[...text].length,words:(text.match(/\S+/gu)||[]).length,paragraphs:text.split(/\n\s*\n/u).length,roman_candidate:/(?:^|\s)[IVXLCDM]{1,6}\.\s/u.test(text),numbered_candidate:/(?:^|\s)\d{1,3}[.)]\s/u.test(text),title_markup_candidate:/<title\b/i.test(markup),superscript_markup_candidate:/<hi\b[^>]*type=["']super/i.test(markup),leading_number_candidate:/^\d{1,3}(?:[.)])?\s/u.test(text),multi_verse:scopeSpan!==null&&scopeSpan>1,projection_override:override?.recovery?.reader_action??null});
 }
 if(Number.isInteger(indexAuthor?.reader_visible_entries)&&indexAuthor.reader_visible_entries!==visible)emit('index_visible_count_mismatch',{expected:indexAuthor.reader_visible_entries,actual:visible});
 if(Number.isInteger(indexAuthor?.indexed_verse_count)&&indexAuthor.indexed_verse_count!==routes)emit('index_route_count_mismatch',{expected:indexAuthor.indexed_verse_count,actual:routes});
 return {records,dispositions,issues,original:d.entries.length,visible,routes,associations};
}

function jacobRows(j){if(j.authorId!=='jacob-lannom'||!Array.isArray(j.entries))throw Error('Jacob contract');return j.entries.map(e=>{if(!e.scopeKey||typeof e.commentary!=='string'||!e.commentary.trim())throw Error('Invalid Jacob entry');const text=e.commentary.trim();return {author:'jacob-lannom',id:e.scopeKey,scope_type:e.scopeType,version:e.currentVersion,text,utf16:text.length,codepoints:[...text].length,words:(text.match(/\S+/gu)||[]).length,paragraphs:text.split(/\n\s*\n/u).length,roman_candidate:/(?:^|\s)[IVXLCDM]{1,6}\.\s/u.test(text),numbered_candidate:/(?:^|\s)\d{1,3}[.)]\s/u.test(text)}})}

function summarize(records){const groups={};for(const r of records)(groups[r.author]??=[]).push(r);return Object.fromEntries(Object.entries(groups).sort().map(([a,rs])=>{const dist=k=>{const x=rs.map(r=>r[k]).sort((a,b)=>a-b),q=p=>x[Math.floor((x.length-1)*p)]??null;return{total:x.reduce((a,b)=>a+b,0),min:q(0),p25:q(.25),median:q(.5),p75:q(.75),p90:q(.9),p99:q(.99),max:q(1)}};return[a,{entries:rs.length,utf16:dist('utf16'),codepoints:dist('codepoints'),words:dist('words'),length_bands:{under500:rs.filter(r=>r.utf16<500).length,from500_to1499:rs.filter(r=>r.utf16>=500&&r.utf16<1500).length,from1500_to2999:rs.filter(r=>r.utf16>=1500&&r.utf16<3000).length,at_least3000:rs.filter(r=>r.utf16>=3000).length},signals:Object.fromEntries(['roman_candidate','numbered_candidate','title_markup_candidate','superscript_markup_candidate','leading_number_candidate','multi_verse'].map(k=>[k,rs.filter(r=>r[k]).length])),multiple_paragraphs:rs.filter(r=>r.paragraphs>1).length,projection_overrides:rs.filter(r=>r.projection_override).length}] }))}
export {extractHelpers,makeReader,scanChapter,jacobRows,summarize};
