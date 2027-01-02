/* SOTW Bible Reader v0.9. Read-only word study UI on accepted SOTW chapter data. */
(function(){
  const actualVerseTitle = () => {
    if(!modernStudyVerse)return;
    betaHeading.textContent=bookInfo().name+' '+state.chapter+' · Verse '+modernStudyVerse;
    const title=document.createElement('span');
    title.textContent=betaHeading.textContent;
    function step(delta){
      const btn=document.createElement('button');
      btn.type='button';btn.textContent=delta<0?'‹':'›';
      btn.setAttribute('aria-label',delta<0?'Previous verse':'Next verse');
      btn.disabled=!modernSourceVerse(modernStudyVerse+delta);
      btn.onclick=()=>{
        const next=modernStudyVerse+delta;
        if(!modernSourceVerse(next)||!btn.isConnected)return;
        selectStudyVerse(next,null);
        const target=betaHeading.querySelectorAll('button')[delta<0?0:1];
        (target.disabled?betaHeading.querySelector('button:enabled'):target)?.focus({preventScroll:true});
      };
      return btn;
    }
    betaHeading.replaceChildren(step(-1),title,step(1));

  };

  // Doctrine tags belong on evidence-matched Jacob commentary entries,
  // not as a separate generic verse-study widget.
  const languageButton=document.createElement('button');
  languageButton.id='originalLanguageEntry';
  languageButton.type='button';
  languageButton.hidden=true;
  modernStudyCard.after(languageButton);

  let languageEvidence=[];
  let languageGeneration=0;
  let currentSourceWord=null;
  let resumeWordByWord=false;
  function revealWords(list){
    if(!list.isConnected||!list.animate||document.body.classList.contains('desktop-workspace')||
       matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    // One soft edge travels down the visible list. No timers or per-row delays.
    const height=list.offsetHeight,span=Math.min(height,studyOverlayBody.clientHeight);
    if(!span)return;
    const frames=[{opacity:.28},{opacity:1}];
    if(CSS.supports('mask-image','linear-gradient(black,transparent)')){
      const maskImage='linear-gradient(black '+height+'px, transparent '+(height+span)+'px)';
      const maskSize='100% '+(2*height+span)+'px';
      Object.assign(frames[0],{maskImage,maskSize,maskPosition:'0px -'+(height+span)+'px'});
      Object.assign(frames[1],{maskImage,maskSize,maskPosition:'0px '+(span-height)+'px'});
    }
    const reveal=list.animate(frames,{id:'word-reveal',duration:440,easing:'ease-out'});
    const finish=()=>reveal.cancel();
    list.addEventListener('focusin',finish,{once:true});
    list.addEventListener('pointerdown',finish,{once:true});
    reveal.finished.catch(()=>{}).then(()=>{
      list.removeEventListener('focusin',finish);list.removeEventListener('pointerdown',finish);
    });
  }
  let dictionaryReturnToAtlas=false;
  let atlasReturn=null;
  // Publisher BSB IDs may include zero padding (G0591), while the SOTW
  // Strong's lexicon is indexed by unpadded canonical IDs (strongs:G591).
  // Preserve source display; normalize ONLY dictionary lookups.
  function canonicalStrongsEntryKey(id){
    const match=/^strongs:([HG])0*(\d+)$/.exec(String(id||''));
    const number=match?Number(match[2]):0;
    return number>0?'strongs:'+match[1]+number:null;
  }
  function noLongerCurrent(request,generation,book,chapter,verse,edition){
    return request!==modernStudyRequest||generation!==languageGeneration||
      !document.body.classList.contains('study-open')||
      state.book!==book||state.chapter!==chapter||modernStudyVerse!==verse||state.edition!==edition;
  }
  function chapterEvidenceUrl(book,chapter){
    const partition=BOOKS.findIndex(b=>b.code===book)<19
      ?'SOTW-Original-Languages/original-language-resources'
      :'SOTW-Original-Languages-2/original-language-resources';
    return 'https://raw.githubusercontent.com/'+partition+'/main/study-data/v2/chapters/'+book+'/'+String(chapter).padStart(2,'0')+'.json';
  }
  async function populateSourceForms(){
    const request=modernStudyRequest,generation=++languageGeneration;
    const book=state.book,chapter=state.chapter,verse=modernStudyVerse,edition=state.edition;
    languageButton.hidden=true;languageEvidence=[];
    if(!verse)return;
    // The published HelloAO BSB interlinear covers the full Bible and directly
    // supplies BSB English-order rank + publisher gloss for each source word.
    // It must not depend on our separate three-verse verified-token pilot.
    if(edition==='BSB'){
      const name=document.createElement('span');name.textContent='WORD by WORD';
      const meta=document.createElement('small');meta.textContent='BSB interlinear ›';
      languageButton.replaceChildren(name,meta);languageButton.hidden=false;
      if(resumeWordByWord){resumeWordByWord=false;renderSourceList();}
      return;
    }
    if(resumeWordByWord&&!document.body.classList.contains('desktop-workspace')){
      openStudyLayer('source-forms','WORD by WORD');
      studyOverlayBody.append(makeVerseNavigation(),verseBox());
    }
    try{
      const data=await getJson(chapterEvidenceUrl(book,chapter));
      if(edition==='ASV1901'||edition==='WEBSTER1833')await checkDerived(data,edition,book,chapter,verse);
      if(noLongerCurrent(request,generation,book,chapter,verse,edition))return;
      if(data.book_code!==book||Number(data.chapter)!==Number(chapter))return;
      const rows=data.verses?.[book+'.'+chapter+'.'+verse]?.[edition]||[];
      languageEvidence=rows.filter(row=>
        Array.isArray(row.strongs_ids)&&row.strongs_ids.some(id=>/^strongs:[HG]\d+$/.test(id)) &&
        typeof row.source_location_kind==='string');
      if(!languageEvidence.length){
        if(resumeWordByWord){resumeWordByWord=false;renderSourceList();}
        return;
      }
      const greek=BOOKS.findIndex(b=>b.code===book)>=39;
      const name=document.createElement('span');
      name.textContent='WORD by WORD';
      const meta=document.createElement('small');
      meta.textContent='Explore this verse ›';
      languageButton.replaceChildren(name,meta);
      languageButton.hidden=false;
      if(resumeWordByWord){resumeWordByWord=false;renderSourceList();}
    }catch{
      if(!noLongerCurrent(request,generation,book,chapter,verse,edition)&&resumeWordByWord){
        resumeWordByWord=false;renderSourceList();
      }
    }
  }
  function sourceLabel(row){
    const a=row.source_locator||{};
    if(row.source_location_kind==='derived_target_phrase')return {word:a.target_surface,kind:'KJV-derived phrase'};
    if(row.source_location_kind==='source_table_original_language_row_not_english_token')
      return {word:a.original_form||'',secondary:a.transliteration||'',morph:a.parsing_compact||'',kind:'BSB original-language source form'};
    if(row.source_location_kind==='tagged_word_ordinal_not_full_verse_token')
      return {word:a.tagged_surface||'',secondary:'',morph:'',kind:'Native KJV word tag'};
    if(row.source_location_kind==='source_verified_target_english_token_index_zero_based')
      return {word:a.target_surface||'',secondary:'',morph:'',kind:'Verified edition word link'};
    return {word:'',secondary:'',morph:'',kind:''};
  }
  function sourceValidity(row){
    const label=sourceLabel(row);
    return !!label.word&&!!label.kind&&
      row.verse_id===state.book+'.'+state.chapter+'.'+modernStudyVerse &&
      row.strongs_ids.some(id=>/^strongs:[HG]\d+$/.test(id));
  }

  /* Whole-verse optional source atlas. The first click exposes every attested
     form, actual Strong's number and any recorded morphology. Definitions
     arrive directly inside each word's card, without another tap. */
  // Word-by-Word reads the selected English verse in its actual order.
  // Unsupported English positions are plain, while original forms that cannot
  // be confidently aligned still appear in their own authoritative sequence.
  function normalizeAtlasWord(value){
    return String(value||'').toLocaleLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'');
  }
  // KJV ordinals describe source tags, not English offsets. A phrase must
  // occupy the same span in every complete ordered alignment of the verse.
  function kjvGroups(words,rows,assigned,used,lengths){
    if(!rows.some(r=>/\s/u.test(r.source_locator?.tagged_surface||'')))return;
    if(!rows.every((r,i)=>r.edition_id==='KJV1769'&&r.association_type==='native_source_attested'&&
      r.provenance?.source_kind==='native_kjv_usfm_tag'&&
      r.source_location_kind==='tagged_word_ordinal_not_full_verse_token'&&
      r.source_locator?.kind==='kjv_native_usfm_tagged_word_ordinal'&&r.source_locator.ordinal===i+1))return;
    const tags=rows.map(r=>r.source_locator.tagged_surface.trim().split(/\s+/u).map(normalizeAtlasWord));
    const tokens=words.map(normalizeAtlasWord);
    if(tags.some(tag=>tag.some(w=>!w)))return;
    const fits=(tag,i)=>tag.every((w,j)=>tokens[i+j]===w);
    const first=[],last=[];
    let left=0,right=words.length;
    for(const tag of tags){
      while(left+tag.length<=words.length&&!fits(tag,left))left++;
      if(left+tag.length>words.length)return;
      first.push(left);left+=tag.length;
    }
    for(let j=tags.length-1;j>=0;j--){
      const tag=tags[j];right-=tag.length;
      while(right>=0&&!fits(tag,right))right--;
      if(right<0)return;
      last[j]=right;
    }
    // Never displace a working single or turn an ambiguous single into a link.
    for(const [i,row] of assigned){
      const j=row.source_locator.ordinal-1;
      if(first[j]!==i||last[j]!==i)return;
    }
    rows.forEach((row,j)=>{
      const n=tags[j].length,i=first[j];
      if(n<2||i!==last[j]||row.strongs_ids.length!==1)return;
      const surface=row.source_locator.tagged_surface.trim().replace(/\s+/gu,' ');
      if(normalizeAtlasWord(words.slice(i,i+n).join(' '))!==normalizeAtlasWord(surface))return;
      assigned.set(i,row);used.add(row);lengths.set(i,n);
    });
  }
  // The compact projection contains reviewed KJV-derived associations only.
  // Bind each set to its exact edition text, accepted links and KJV tags.
  const derivedURL=new URL('derived-phrases.v1.json',document.currentScript.src);
  let projection;
  const checkedGroups=new WeakMap();
  async function checkDerived(data,edition,book,chapter,verse){
    if(!['ASV1901','WEBSTER1833'].includes(edition)||!['MAT','MRK','LUK','JHN','REV','ACT'].includes(book))return;
    try{
      const id=book+'.'+chapter+'.'+verse,source=data.verses[id],rows=source[edition];
      const raw=displayVerseText(modernSourceVerse(verse)).replace(/^\s*[¶§]+\s*/u,'');
      projection??=getJson(derivedURL.href).catch(()=>{projection=null;return null});
      const index=await projection,entry=index?.[edition]?.[id];
      if(index?.kind!=='supported_kjv_derived_phrase'||index.version!==1||!entry||!rows.length)return;
      const [expected,links]=entry;
      const bytes=new TextEncoder().encode(JSON.stringify([raw,rows,source.KJV1769,links]));
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==expected)return;
      checkedGroups.set(rows[0],{links,text:raw.trim().replace(/\s+/gu,' ')});
    }catch{/* Missing or changed evidence leaves the existing single links intact. */}
  }
  function addDerived(words,rows,assigned,lengths){
    const checked=checkedGroups.get(rows[0]);
    if(!checked||assigned.size!==rows.length||words.join(' ')!==checked.text)return;
    const pending=[];let end=0;
    for(const [start,surface,kjvStart,ordinal,strong,bounds] of checked.links){
      const n=surface.split(' ').length;
      if(n<2||start<end||words.slice(start,start+n).join(' ')!==surface)return;
      for(let i=start;i<start+n;i++)if(assigned.has(i))return;
      end=start+n;
      pending.push([start,n,{edition_id:state.edition,verse_id:rows[0].verse_id,
        association_type:'supported_kjv_derived_phrase',strongs_ids:[strong],
        source_location_kind:'derived_target_phrase',source_locator:{target_surface:surface,
        target_token_index_zero_based:start,kjv_source_token_index_zero_based:kjvStart},
        provenance:{source_kind:'kjv_usfm_source_to_target_phrase',kjv_tag_ordinal:ordinal,
          method:bounds?'exact_locally_anchored_phrase':'exact_ordered_verse_phrase',local_bounds:bounds},
        english_word_to_original_occurrence_equivalence_asserted:false}]);
    }
    for(const [start,n,row] of pending){assigned.set(start,row);lengths.set(start,n);}
  }

  function englishAtlasRows(pieces,evidence=languageEvidence){
    const rows=evidence.filter(sourceValidity);
    const assigned=new Map(),used=new Set(),lengths=new Map();
    const words=pieces.filter(piece=>!(/^\s+$/u.test(piece)));
    if(['ASV1901','WEBSTER1833'].includes(state.edition)){
      for(const row of rows){
        if(row.source_location_kind!=='source_verified_target_english_token_index_zero_based')continue;
        const index=row.source_locator?.target_token_index_zero_based;
        if(!Number.isInteger(index)||!words[index]||
          normalizeAtlasWord(words[index])!==normalizeAtlasWord(row.source_locator?.target_surface))continue;
        if(!assigned.has(index)){assigned.set(index,row);used.add(row);}
      }
      addDerived(words,rows,assigned,lengths);
    }else if(state.edition==='KJV1769'){
      const groups=new Map();
      for(const row of rows){
        if(row.source_location_kind!=='tagged_word_ordinal_not_full_verse_token')continue;
        const key=normalizeAtlasWord(row.source_locator?.tagged_surface);
        if(!key)continue;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(row);
      }
      // SOTW's tagged records are already ordered. For repeated English
      // words, pair first-to-first only when occurrence counts agree exactly.
      // No browser linguistics, guesses or token matches on unequal counts.
      const positions=new Map();
      words.forEach((word,index)=>{
        const key=normalizeAtlasWord(word);
        if(!key)return;
        if(!positions.has(key))positions.set(key,[]);
        positions.get(key).push(index);
      });
      for(const [key,records] of groups){
        const englishPositions=positions.get(key)||[];
        if(englishPositions.length!==records.length)continue;
        englishPositions.forEach((index,i)=>{assigned.set(index,records[i]);used.add(records[i]);});
      }
      if(rows.length===evidence.length)kjvGroups(words,rows,assigned,used,lengths);
    }
    return {words,assigned,lengths,unpositioned:rows.filter(row=>!used.has(row))};
  }
  function makeAtlasCard(row,displayWord,grouped=false){
    const descriptor=sourceLabel(row);
    const id=(row.strongs_ids||[]).find(x=>/^strongs:[HG]\d+$/.test(x))||'';
    // Card is a container with two sibling actions. Never nest a dictionary
    // button inside the word button; that causes unreliable mobile taps.
    const wrapper=document.createElement('div');wrapper.className='word-sequence-card';
    const card=document.createElement('div');
    card.className='word-sequence-main word-sequence-static';
    const left=document.createElement('div');left.className='word-atlas-text';
    const top=document.createElement('div');top.className='word-atlas-head';
    const word=document.createElement('strong');
    word.textContent=displayWord||descriptor.word;
    const number=document.createElement('span');number.className='lexical-strongs';
    number.textContent=id?id.replace('strongs:',''):'';
    top.append(word,number);left.append(top);
    if(row.bsbInterlinear){
      const sourceForm=document.createElement('span');sourceForm.className='word-atlas-bsb-original';
      sourceForm.textContent=descriptor.word;left.append(sourceForm);
    }
    if(descriptor.secondary){
      const trans=document.createElement('span');trans.textContent=descriptor.secondary;left.append(trans);
    }
    const original=document.createElement('span');original.className='word-atlas-original';
    const short=document.createElement('span');short.className='word-atlas-short';
    // Lead with attested word meaning; source morphology remains available.
    left.append(short);
    if(descriptor.morph){
      const grammar=document.createElement('span');grammar.className='word-atlas-grammar';
      grammar.textContent=descriptor.morph;left.append(grammar);
    }
    left.append(original);window.addOccurrences?.(left,row.strongs_ids||[]);card.append(left);wrapper.append(card);
    const match=id.match(/^strongs:([HG])(\d+)$/);
    const lang=match?.[1],num=Number(match?.[2]||0);
    if(Number.isInteger(num)&&num>0&&num<=(lang==='H'?8674:5624)){
      const first=Math.floor((num-1)/250)*250+1,last=Math.min(first+249,lang==='H'?8674:5624);
      const pad=n=>String(n).padStart(5,'0');
      const url='https://raw.githubusercontent.com/SOTW-Original-Languages/original-language-resources/main/study-data/v1/lexicon/'+lang+'/'+lang+pad(first)+'-'+pad(last)+'.json';
      getJson(url).then(data=>{
        if(!card.isConnected||studyView!=='source-forms')return;
        const entry=data.entries?.[canonicalStrongsEntryKey(id)]||data.entries?.[id];
        if(entry?.headword){
          original.textContent=[entry.headword,entry.transliteration].filter(Boolean).join(' · ');
        }
        const definition=entry?.definitions?.concise_source_authored;
        if(typeof definition==='string'&&definition.trim()){
          short.textContent=sotwQuickDisplayMeaning(definition,id);offerFullStrong(left,entry,id,displayWord||descriptor.word);
        }
      }).catch(()=>{});
    }
    // Show a secondary Webster control ONLY if a real, nonempty exact
    // English headword is published in SOTW's 1828 dictionary.
    // Original-only BSB Greek/Hebrew rows have no claimed English token link.
    const englishWord=row.bsbInterlinear
      ? (/^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(websterHeadword(displayWord))?displayWord:'')
      : (displayWord || (row.source_location_kind==='tagged_word_ordinal_not_full_verse_token' ||
        row.source_location_kind==='source_verified_target_english_token_index_zero_based'
          ?descriptor.word:''));
    if(englishWord&&typeof getSotwWebster1828==='function'){
      getSotwWebster1828().then(()=>{
        if(!wrapper.isConnected||studyView!=='source-forms')return;
        if(grouped){
          linkPhraseHeadwords(word,englishWord,button=>{
            dictionaryReturnToAtlas=true;
            atlasReturn={nodes:Array.from(studyOverlayBody.children).filter(n=>n.id!=='voices'),scroll:studyOverlayBody.scrollTop,request:modernStudyRequest,focus:button};
          });
          return;
        }
        const dictionary=atlasDictionaryButton(websterLinkedHeadword(englishWord,row.strongs_ids?.length===1?id:null,state.edition));
        if(dictionary)(left.querySelector('.oc-bar')||lexicalActions(left)).append(dictionary);
      }).catch(()=>{/* Absent dictionary data must not display a dead control. */});
    }
    return wrapper;
  }
  function atlasDictionaryButton(englishWord){
    if(!websterDefinitionsFor(englishWord).length)return;
    const dictionary=document.createElement('button');dictionary.type='button';
    dictionary.className='lex-webster';
    dictionary.textContent='W·1828 ›';
    dictionary.setAttribute('aria-label','Read Noah Webster’s 1828 dictionary definition for '+englishWord);
    dictionary.addEventListener('click',event=>{
      event.stopPropagation();
      if(!websterDefinitionsFor(englishWord).length)return;
      dictionaryReturnToAtlas=true;
      atlasReturn={nodes:Array.from(studyOverlayBody.children).filter(n=>n.id!=='voices'),scroll:studyOverlayBody.scrollTop,request:modernStudyRequest,focus:dictionary};
      showWebsterDictionary(englishWord);
    });
    return dictionary;
  }
  function makeWordLine(word){
    const line=document.createElement('div');line.className='word-sequence-plain';
    const content=document.createElement('span');content.textContent=word;
    const rule=document.createElement('span');rule.className='word-sequence-rule';
    rule.setAttribute('aria-hidden','true');line.append(content,rule);
    // Use the same English word boundaries as the verse box. Never add Strong’s here.
    getSotwWebster1828().then(()=>{
      if(!line.isConnected||studyView!=='source-forms')return;
      const words=Array.from(word.matchAll(/\p{L}+(?:['’-]\p{L}+)*/gu));
      if(!words.some(m=>websterDefinitionsFor(m[0]).length))return;
      const fragment=document.createDocumentFragment();
      words.forEach((m,i)=>{
        const row=line.cloneNode(true);
        row.firstChild.textContent=word.slice(i?m.index:0,words[i+1]?.index);
        const button=atlasDictionaryButton(m[0]);
        if(button){row.classList.add('lex-actions');row.append(button);}
        fragment.append(row);
      });
      line.replaceWith(fragment);
    }).catch(()=>{/* Keep the plain word when the dictionary is unavailable. */});
    return line;
  }
  function makeVerseNavigation(){
    const bar=document.createElement('nav');bar.className='word-sequence-nav';
    bar.setAttribute('aria-label','Navigate verses in Word-by-Word');
    const prev=document.createElement('button'),next=document.createElement('button');
    prev.type=next.type='button';prev.textContent='‹';next.textContent='›';
    const max=Number(state.index?.verse_count||state.bible?.verses?.length||0);
    prev.disabled=modernStudyVerse<=1;next.disabled=modernStudyVerse>=max;
    prev.setAttribute('aria-label','Previous verse');next.setAttribute('aria-label','Next verse');
    const label=document.createElement('span');
    label.textContent=bookInfo().name+' '+state.chapter+':'+modernStudyVerse;
    prev.addEventListener('click',()=>moveWordByWord(-1));
    next.addEventListener('click',()=>moveWordByWord(1));
    bar.append(prev,label,next);return bar;
  }
  function moveWordByWord(delta){
    const verse=modernStudyVerse+delta;
    if(!modernSourceVerse(verse))return;
    // Let the normal read-only reader refresh every scope, then restore atlas.
    resumeWordByWord=true;modernStudyVerse=verse;chooseVerse(verse);betaOpen();
  }
  /* Full publisher BSB interlinear, in the BSB English translation's
     documented bsbPos order. Each gloss is a publisher-supplied phrase for a
     source word, NOT a numeric English token offset. Untranslated words remain
     visible. The existing verse text above is never retokenized or rewritten. */
  let bsbWordByWordGeneration=0;
  async function renderBsbWordByWord(){
    const gen=++bsbWordByWordGeneration,request=modernStudyRequest;
    const book=state.book,chapter=state.chapter,verse=modernStudyVerse,edition=state.edition;
    openStudyLayer('source-forms','WORD by WORD');
    currentSourceWord=null;
    for(const child of Array.from(studyOverlayBody.children)){
      if(child.id!=='voices')child.remove();
    }
    studyOverlayBody.append(makeVerseNavigation());
    const originalVerse=modernSourceVerse(verse);
    const displayed=(typeof displayVerseText==='function'?displayVerseText(originalVerse):'')
      .replace(/^\s*[¶§]+\s*/u,'');
    const passage=document.createElement('p');passage.className='word-sequence-verse';
    passage.textContent=displayed;studyOverlayBody.append(passage);
    const mobile=!document.body.classList.contains('desktop-workspace');
    const results=mobile?document.createElement('div'):studyOverlayBody;
    const caption=document.createElement('p');caption.className='word-sequence-caption';
    caption.textContent='BSB word-by-word · English translation order';results.append(caption);
    const explanation=document.createElement('p');explanation.className='word-sequence-note';
    explanation.textContent='Aligned BSB English phrases supplied by Berean / HelloAO, with the corresponding original words. One phrase may contain several English words.';
    results.append(explanation);
    const list=document.createElement('div');list.className='word-sequence-list';
    studyOverlayBody.append(list);
    const loading=document.createElement('p');loading.className='word-sequence-note';
    loading.textContent='Loading Berean interlinear words…';list.append(loading);
    const bottom=makeVerseNavigation();
    if(!mobile)studyOverlayBody.append(bottom);
    function mountResults(){
      if(mobile){
        list.replaceWith(results);
        results.append(list);
        studyOverlayBody.append(bottom);
      }
    }
    const current=()=>gen===bsbWordByWordGeneration&&request===modernStudyRequest&&
      state.book===book&&state.chapter===chapter&&modernStudyVerse===verse&&state.edition===edition&&
      document.body.classList.contains('study-open')&&studyView==='source-forms';
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000);
    try{
      const url='https://raw.githubusercontent.com/SOTW-BSB/-bsb-resources/main/data/bsb/helloao-interlinear/v1/chapters/'+
        book+'/'+String(chapter).padStart(2,'0')+'.json';
      const response=await fetch(url,{cache:'no-store',signal:controller.signal});
      if(!response.ok)throw Error('Interlinear chapter HTTP '+response.status);
      const data=await response.json();
      if(!current())return;
      if(data.schema!=='sotw-bsb-helloao-interlinear-source/1.0.0'||
        data.book_code!==book||Number(data.chapter)!==Number(chapter)||data.edition_id!=='BSB')
        throw Error('Interlinear chapter identity mismatch');
      const found=data.verses?.find(v=>v.id===book+'.'+chapter+'.'+verse&&Number(v.verse)===verse);
      const words=Array.isArray(found?.words)?found.words:[];
      const ordered=words.filter(w=>Number.isInteger(w.pos)&&w.pos>0&&
        Number.isInteger(w.bsbPos)&&w.bsbPos>0&&typeof w.text==='string'&&w.text.trim())
        .sort((a,b)=>a.bsbPos-b.bsbPos||a.pos-b.pos);
      if(ordered.length!==words.length)throw Error('Interlinear word fields incomplete');
      mountResults();
      list.replaceChildren();
      if(!ordered.length){
        const unavailable=document.createElement('p');unavailable.className='word-sequence-note';
        unavailable.textContent='No published BSB word alignment for this verse.';list.append(unavailable);return;
      }
      for(const w of ordered){
        const strongs=/^[HG]\d{1,5}$/.test(w.strongs||'')?w.strongs:'';
        const row={
          bsbInterlinear:true,verse_id:book+'.'+chapter+'.'+verse,
          strongs_ids:strongs?['strongs:'+strongs]:[],
          source_location_kind:'source_table_original_language_row_not_english_token',
          source_locator:{original_form:w.text,transliteration:w.transliteration||'',
            parsing_compact:w.parsingFull||w.parsing||''}
        };
        const gloss=w.gloss===null?'Not separately translated':
          String(w.gloss||'').trim()||'Not separately translated';
        list.append(makeAtlasCard(row,gloss));
      }
      const source=document.createElement('p');source.className='word-sequence-note';
      source.textContent='Source: Berean Standard Bible Interlinear via HelloAO. English phrase/order is publisher-provided; source-language position is separately retained.';
      results.append(source);
      if(mobile)revealWords(results);
    }catch(e){
      if(!current())return;
      if(mobile&&!results.isConnected)mountResults();
      loading.textContent='The BSB interlinear could not be loaded. The original Bible verse is unchanged.';
    }finally{clearTimeout(timeout);}
  }
  function verseBox(){
    const selected=modernSourceVerse(modernStudyVerse);
    const verse=document.createElement('p');verse.className='word-sequence-verse';
    verse.textContent=(typeof displayVerseText==='function'?displayVerseText(selected):(selected?.spans||[]).map(x=>x.text||'').join('')).replace(/^\s*[¶§]+\s*/u,'');
    return verse;
  }
  function renderSourceList(){
    if(state.edition==='BSB'){renderBsbWordByWord();return;}
    openStudyLayer('source-forms','WORD by WORD');
    currentSourceWord=null;
    for(const child of Array.from(studyOverlayBody.children)){
      if(child.id!=='voices')child.remove();
    }
    studyOverlayBody.append(makeVerseNavigation());
    const verse=verseBox(),raw=verse.textContent;
    studyOverlayBody.append(verse);
    const section=document.createElement('p');section.className='word-sequence-caption';
    section.textContent='Read the verse word by word';studyOverlayBody.append(section);
    const sequence=document.createElement('div');sequence.className='word-sequence-list';
    const pieces=raw.match(/\s+|\S+/gu)||[];
    const {words,assigned,lengths,unpositioned}=englishAtlasRows(pieces);
    for(let index=0;index<words.length;){
      const n=lengths.get(index)||1;
      const word=words.slice(index,index+n).join(' ');
      const row=assigned.get(index);
      sequence.append(row?makeAtlasCard(row,word,n>1):makeWordLine(word));
      index+=n;
    }
    studyOverlayBody.append(sequence);
    if(words.length&&!document.body.classList.contains('desktop-workspace')){
      const results=document.createElement('div');
      section.replaceWith(results);results.append(section,sequence);
      revealWords(results);
    }
    if(unpositioned.length&&state.edition==='BSB'){
      const sourceTitle=document.createElement('p');sourceTitle.className='word-sequence-caption';
      sourceTitle.textContent=BOOKS.findIndex(b=>b.code===state.book)>=39
        ?'Greek words in source order':'Hebrew words in source order';
      studyOverlayBody.append(sourceTitle);
      if(state.edition==='BSB'){
        const note=document.createElement('p');note.className='word-sequence-note';
        note.textContent='These original-language forms belong to this verse; their exact English word positions are not supplied by the source.';
        studyOverlayBody.append(note);
      }
      for(const row of unpositioned)studyOverlayBody.append(makeAtlasCard(row));
    }
    if(!words.length){
      const none=document.createElement('p');none.className='word-sequence-note';
      none.textContent='Verse text is not available in this edition.';studyOverlayBody.append(none);
    }
    studyOverlayBody.append(makeVerseNavigation());
  }
  /* A tap on an attested original-language source word puts its short Strong's
     explanation immediately below the verse, without requiring a second click
     or leaving the main study. Full lexical detail is a separate opt-in. */
  languageButton.addEventListener('click',renderSourceList);

  /* Passage, verse, selected word lexical detail, optional source forms,
     then Commentary. Jacob doctrine/aliases are nested inside Jacob's
     own commentary entry instead of this shared study region. */
  const studyScroll=document.createElement('div');
  studyScroll.id='studyBodyScroll';
  betaSection.querySelector('.tools').after(studyScroll);
  const order=[
    betaHeading,
    modernStudyCard,
    betaWords,
    betaWordDetail,
    languageButton,
    modernCommentaryMenu,
    document.getElementById('asvSourceEntry'),
    // Share Scripture is always the final study action.
    shareVerseAction
  ];
  for(const node of order){if(node)studyScroll.append(node);}
  // The nested lexical/author/PDF overlay stays fixed within the study panel.
  betaSection.append(studyOverlay);

  // Remove editorial paragraph symbols only in the displayed verse, never in
  // authoritative Scripture text files or passage source hashes.
  const previousPlainVerse=modernPlainVerse;
  modernPlainVerse=function(){
    previousPlainVerse();
    for(const textNode of Array.from(modernStudyCard.childNodes)){
      if(textNode.nodeType!==3)continue;
      if(/^\s*[¶§]/u.test(textNode.nodeValue||'')){
        textNode.nodeValue=textNode.nodeValue.replace(/^\s*[¶§]+\s*/u,'');
      }
      break;
    }
  };
  /* Both English-token surfaces consume the SAME resolver. Retain published
     ASV/Webster offsets and the existing KJV atlas occurrence-count rule.
     BSB phrase glosses remain separate: they do not supply token offsets. */
  // Only complete, ordered publisher gloss runs can supply BSB phrase boundaries.
  async function bsbPhrases(request){
    const {book,chapter}=state,verse=modernStudyVerse;
    try{
      const data=await getJson('https://raw.githubusercontent.com/SOTW-BSB/-bsb-resources/main/data/bsb/helloao-interlinear/v1/chapters/'+book+'/'+String(chapter).padStart(2,'0')+'.json');
      if(request!==modernStudyRequest||state.edition!=='BSB'||state.book!==book||state.chapter!==chapter||modernStudyVerse!==verse||!document.body.classList.contains('study-open'))return;
      if(data.schema!=='sotw-bsb-helloao-interlinear-source/1.0.0'||data.edition_id!=='BSB'||data.book_code!==book||Number(data.chapter)!==chapter)return;
      const words=data.verses.find(v=>v.id===book+'.'+chapter+'.'+verse&&Number(v.verse)===verse)?.words;
      if(!words?.length||new Set(words.map(w=>w.bsbPos)).size!==words.length)return;
      const raw=displayVerseText(modernSourceVerse(verse)).replace(/^\s*[¶§]+\s*/u,'');
      if(modernStudyCard.textContent!==raw||modernStudyCard.querySelector('.is-open')||modernStudyCard.contains(document.activeElement))return;
      const tokens=Array.from(raw.matchAll(/\S+/gu)),links=[];
      const trim=s=>s.replace(/^[“‘"'(]+|[”’"'),.;:!?]+$/gu,'');
      let i=0;
      for(const w of [...words].sort((a,b)=>a.bsbPos-b.bsbPos)){
        if(!Number.isInteger(w.bsbPos)||w.bsbPos<1||!w.text)return;
        if(w.gloss===null||w.gloss==='. . .')continue;
        if(!w.gloss?.trim())return;
        const supplied=/[[\]]/.test(w.gloss);
        for(const part of w.gloss.trim().split(/\s+/u)){
          if(!tokens[i]||trim(tokens[i][0])!==part.replace(/[[\]]/g,''))return;
          if(!supplied&&/^[HG]\d{1,5}$/.test(w.strongs)&&Number(w.strongs.slice(1))>0)
            links.push([i,w]);
          i++;
        }
      }
      if(i!==tokens.length||!links.length)return;
      const fragment=document.createDocumentFragment();let end=0;
      for(const [index,w] of links){
        const token=tokens[index],id=w.strongs[0]+Number(w.strongs.slice(1));
        const row={bsbPhrase:w.gloss,strongs_ids:['strongs:'+id],source_locator:{parsing_compact:w.parsingFull||w.parsing}};
        const btn=modernWordButton(token[0],row,index,request);
        btn.setAttribute('aria-label',token[0]+' — Study BSB phrase '+w.gloss);
        fragment.append(raw.slice(end,token.index),btn);end=token.index+token[0].length;
      }
      fragment.append(raw.slice(end));
      if(fragment.textContent!==raw)return;
      modernStudyCard.replaceChildren(fragment);
      if(typeof addEnglishWordTargets==='function')addEnglishWordTargets();
    }catch{/* Keep the original, unlinked text on absent or malformed evidence. */}
  }
  const previouslyAligned=modernLoadAlignedWords;
  modernLoadAlignedWords=async function(request){
    const edition=state.edition;
    if(edition==='BSB')return bsbPhrases(request);
    if(!['KJV1769','ASV1901','WEBSTER1833'].includes(edition))return previouslyAligned(request);
    const book=state.book,chapter=state.chapter,verse=modernStudyVerse;
    try{
      const evidence=await getJson(chapterEvidenceUrl(book,chapter));
      if(edition==='ASV1901'||edition==='WEBSTER1833')await checkDerived(evidence,edition,book,chapter,verse);
      if(request!==modernStudyRequest||!document.body.classList.contains('study-open')||
         state.book!==book||state.chapter!==chapter||modernStudyVerse!==verse||state.edition!==edition)return;
      if(evidence.book_code!==book||Number(evidence.chapter)!==Number(chapter))return;
      const rows=evidence.verses?.[book+'.'+chapter+'.'+verse]?.[edition]||[];
      const raw=displayVerseText(modernSourceVerse(verse)).replace(/^\s*[¶§]+\s*/u,'');
      const pieces=raw.match(/\s+|\S+/gu)||[];
      const {assigned,lengths}=englishAtlasRows(pieces,rows);
      let position=0;const fragment=document.createDocumentFragment();
      for(let i=0;i<pieces.length;i++){
        const piece=pieces[i];
        if(/^\s+$/u.test(piece)){fragment.append(document.createTextNode(piece));continue;}
        const n=lengths.get(position);
        if(n){
          const end=i+2*n-1,phrase=pieces.slice(i,end).join('');
          const core=phrase.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'');
          const start=phrase.indexOf(core);
          const btn=modernWordButton(core,assigned.get(position),position,request);
          btn.dataset.kjvGroup='true';
          btn.setAttribute('aria-label','Study source-linked phrase '+core);
          fragment.append(phrase.slice(0,start),btn,phrase.slice(start+core.length));
          i=end-1;position+=n;continue;
        }
        const row=assigned.get(position);
        fragment.append(row?modernWordButton(piece,row,position,request):document.createTextNode(piece));
        position++;
      }
      if(fragment.textContent!==raw)return;
      modernStudyCard.replaceChildren(fragment);
      if(typeof addEnglishWordTargets==='function')addEnglishWordTargets();
    }catch{/* No supported association: keep the verse readable. */}
  };

  /* Inline Strong's details use the same source row as WORD by WORD. */
  modernWordButton=function(token,row,index,request){
    const btn=document.createElement('button');btn.type='button';btn.className='word-target';
    btn.dataset.wordIndex=String(index);btn.textContent=token;
    btn.setAttribute('aria-label','Study source-linked word '+token);
    btn.addEventListener('click',async()=>{
      if(btn.classList.contains('is-open')){
        btn.classList.remove('is-open');currentLexical=null;
        betaWordDetail.replaceChildren();return;
      }
      modernStudyCard.querySelectorAll('.word-target.is-open,.webster-word.is-open').forEach(x=>x.classList.remove('is-open'));
      btn.classList.add('is-open');currentLexical=null;betaWordDetail.replaceChildren();
      const id=(row.strongs_ids||[]).find(x=>/^strongs:[HG]\d+$/.test(x));
      if(!id)return;
      // The selected Strong's identifier and contextual morphology are
      // source-controlled; lexical definition is fetched, not inferred.
      const summary=document.createElement('p');summary.className='word-summary-title';
      summary.textContent=token+' · '+id.replace('strongs:','');
      betaWordDetail.append(summary);
      const parsing=row.source_locator?.parsing_compact;
      if(typeof parsing==='string'&&parsing.trim()){
        const morphology=document.createElement('p');morphology.className='word-summary-meta';
        morphology.textContent='Source morphology: '+parsing;
        betaWordDetail.append(morphology);
      }
      await betaLexicon(id,request,token);
      if(request!==modernStudyRequest||!btn.classList.contains('is-open'))return;
      if(typeof parsing==='string'&&parsing.trim()&&currentLexical?.id===id){
        const morphology=document.createElement('p');morphology.className='word-summary-meta';
        morphology.textContent='Source morphology: '+parsing;
        const def=betaWordDetail.querySelector('.word-summary-short');
        if(def)def.before(morphology);else betaWordDetail.append(morphology);
      }
    });
    return btn;
  };

  studyOverlayBack.addEventListener('click',event=>{
    if(studyView==='source-forms')resumeWordByWord=false;
    if(studyView==='dictionary'&&dictionaryReturnToAtlas){
      event.stopImmediatePropagation();
      dictionaryReturnToAtlas=false;
      const saved=atlasReturn;atlasReturn=null;
      if(saved&&saved.request===modernStudyRequest){openStudyLayer('source-forms','WORD by WORD');studyOverlayBody.append(...saved.nodes);studyOverlayBody.scrollTop=saved.scroll;saved.focus?.focus({preventScroll:true});readerLevelMotion(studyOverlayBody,true);}
      else renderSourceList();
      return;
    }
    if(studyView==='source-word-detail'){
      event.stopImmediatePropagation();
      renderSourceList();
    }
  },{capture:true});

  const earlierOpen=betaOpen;
  betaOpen=function(){
    earlierOpen();
    actualVerseTitle();
    populateSourceForms();
  };
  const earlierClose=betaCloseSheet;
  betaCloseSheet=function(){
    resumeWordByWord=false;++languageGeneration;languageEvidence=[];currentSourceWord=null;dictionaryReturnToAtlas=false;atlasReturn=null;
    languageButton.hidden=true;
    earlierClose();
  };
})();

// Keep one Strong’s target in the verse. The rows below the definition offer
// dictionary lookups, using the same word boundaries as addEnglishWordTargets.
function linkPhraseHeadwords(heading,phrase,beforeOpen){
 if(!heading?.isConnected||!heading.textContent.startsWith(phrase))return;
 const parent=heading.closest('.word-atlas-text,#studyWordDetail');
 if(!parent||parent.querySelector('.phrase-row'))return;
 const fragment=document.createDocumentFragment();
 for(const part of phrase.split(/(\p{L}+(?:['’-]\p{L}+)*)/gu)){
  if(!/^\p{L}/u.test(part)||!websterDefinitionsFor(part).length)continue;
  const button=document.createElement('button');
  button.type='button';button.className='lex-webster';button.textContent='W·1828 ›';
  button.setAttribute('aria-label','Read Noah Webster 1828 entry for '+part);
  button.addEventListener('click',event=>{
    event.stopPropagation();beforeOpen?.(button);showWebsterDictionary(part);
  });
  const row=document.createElement('div');row.className='phrase-row';
  const word=document.createElement('span');word.textContent=part;
  row.append(word,button);fragment.append(row);
 }
 parent.append(fragment);
}
function lexicalActions(parent){
 let bar=parent.querySelector('.lex-actions');
 if(!bar){bar=document.createElement('div');bar.className='lex-actions';parent.insertBefore(bar,parent.querySelector(':scope > .oc-study'));}
 return bar;
}
function offerFullStrong(parent,row,id,english){
 // Only the field already cleared for the quick view. Never read expanded prose.
 const raw=row?.definitions?.concise_source_authored;
 if(typeof raw!=='string'||!raw.trim()||id==='strongs:G2309')return;
 const text=raw.trim().replace(/\s+/g,' ');
 if(text===sotwQuickDisplayMeaning(text,id))return;
 const btn=document.createElement('button');btn.type='button';btn.textContent='Full Strong’s ›';
 btn.onclick=()=>renderFullLexical(btn,row,id,english,text);
 lexicalActions(parent).prepend(btn);
}
function renderFullLexical(btn,row,id,english,text){
 const atlas=studyView==='source-forms',scroll=studyOverlayBody.scrollTop;
 const nodes=atlas?Array.from(studyOverlayBody.children).filter(n=>n.id!=='voices'):[];
 const request=modernStudyRequest;
 openStudyLayer('lexical','Full Strong’s');
 const wrap=document.createElement('div');wrap.className='expanded-lexical';
 const title=document.createElement('h3');title.textContent=english+' · '+id.replace('strongs:','');wrap.append(title);
 const head=[row.headword,row.transliteration].filter(Boolean).join(' · ');
 if(head){const line=document.createElement('p');line.textContent=head;wrap.append(line);}
 appendLexicalLine(wrap,'Definition',text);
 const credit=document.createElement('small');credit.textContent='Strong’s '+(id.includes(':G')?'Greek':'Hebrew')+' Dictionary'+(JSON.stringify(row).includes('strongs-greek-xml-1.9-cc0')?' · XML 1.9 · CC0':'');
 wrap.append(credit);studyOverlayBody.append(wrap);
 const stop=new AbortController();
 const observer=new MutationObserver(()=>{if(!wrap.isConnected){stop.abort();observer.disconnect();}});
 observer.observe(studyOverlayBody,{childList:true});
 document.addEventListener('click',e=>{
  if(studyView!=='lexical'||!wrap.isConnected||(!betaClose.contains(e.target)&&!studyOverlayBack.contains(e.target)))return;
  e.stopPropagation();e.preventDefault();stop.abort();observer.disconnect();
  if(atlas&&request===modernStudyRequest){
   openStudyLayer('source-forms','WORD by WORD');studyOverlayBody.append(...nodes);studyOverlayBody.scrollTop=scroll;
  }else hideStudyLayer();
  btn.focus({preventScroll:true});
 },{capture:true,signal:stop.signal});
 studyOverlayBack.focus({preventScroll:true});
}
(()=>{
 const css=document.createElement('style');
 css.textContent=`
 body.mobile-beta #studyBodyScroll #modernStudyVerse button.webster-word{ text-decoration:underline dotted #73b4dc 1px!important;text-underline-offset:3px }
 body.mobile-beta.beta-light #studyBodyScroll #modernStudyVerse button.webster-word{ text-decoration-color:#286c9a!important }
 body.mobile-beta #studyOverlayBody .word-sequence-plain.lex-actions{box-sizing:border-box;align-items:center;overflow-wrap:anywhere;flex-wrap:nowrap!important;gap:10px!important}
 body.mobile-beta #studyOverlayBody .word-sequence-plain.lex-actions>span:first-child{min-width:0}
 body.mobile-beta #studyOverlayBody .word-sequence-plain.lex-actions>.word-sequence-rule{flex:1 1 0;min-width:0;height:1px;background:currentColor!important;opacity:.32;mask-image:linear-gradient(to right,black 50%,transparent);-webkit-mask-image:linear-gradient(to right,black 50%,transparent)}
 body.mobile-beta #studyOverlayBody .word-sequence-plain.lex-actions>.lex-webster{flex:none;white-space:nowrap}
 body.mobile-beta #studyOverlayBody .word-sequence-card .word-atlas-text>.lex-actions{margin-top:-4px!important;padding-top:0!important}
 body.mobile-beta #studyOverlayBody .word-sequence-card .word-atlas-text>.lex-actions button{margin-block:0!important}
 body.mobile-beta #studyOverlayBody:has(.word-sequence-list){margin-top:10px}
 body.mobile-beta .phrase-row{border-top:1px solid #859fad33;font:500 16px system-ui;min-height:39px}
 body.mobile-beta .phrase-row span{overflow-wrap:anywhere;min-width:0}
 body.mobile-beta :is(.lex-actions,.phrase-row){display:flex!important;align-items:center;gap:4px;width:100%;grid-column:1/-1}
 body.mobile-beta :is(#studyOverlayBody,#studyWordDetail) :is(.lex-actions,.phrase-row) button{display:inline-flex!important;align-items:center;background:none!important;border:0!important;box-shadow:none!important;color:var(--accent)!important;font:600 clamp(12px,3.5vw,14px) system-ui!important;width:auto!important;min-height:36px;padding:0!important;white-space:nowrap;cursor:pointer}
 body.mobile-beta :is(.lex-actions,.phrase-row) button.lex-webster{margin-inline-start:auto!important}
 body.mobile-beta #studyWordDetail:has(>.verse-word-preview-close) :is(.lex-actions,.phrase-row){width:calc(100% + 30px)}
 `;document.head.append(css);
})();

(()=>{
 const style=document.createElement('style');
 style.textContent=`
 body.mobile-beta.study-open #studyBodyScroll #studyHeading{display:flex!important;align-items:center;justify-content:center;gap:12px}
 body.mobile-beta.study-open #studyHeading button{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;background:none;border:none;color:inherit;font:500 26px/1 system-ui;width:40px;height:38px;padding:0}
 body.mobile-beta #studyHeading button:disabled{opacity:.3;cursor:default}
 body.mobile-beta #modernStudyVerse button.quick-jacob{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;width:31px;height:32px;padding:0;margin:-3px 1px 0 -5px;border:none;background:transparent;color:#9ac6bb;cursor:pointer}
 body.mobile-beta.beta-light #modernStudyVerse button.quick-jacob{color:#347c72}
 .quick-jacob::before{content:"";width:9px;height:9px;background:currentColor;transform:rotate(45deg);border-radius:1px}
 `;
 document.head.append(style);
 const sync=()=>{
   if(!modernStudyVerse||modernStudyCard.querySelector('.quick-jacob'))return;
   const author=availableAuthors.find(a=>a.id==='jacob-lannom');
   if(!author||!state.jacob.some(e=>jacobDirectAt(e,modernStudyVerse)&&e.commentary?.trim()))return;
   const btn=document.createElement('button');btn.type='button';btn.className='quick-jacob';
   btn.setAttribute('aria-label','Read Jacob Lannom commentary on '+bookInfo().name+' '+state.chapter+':'+modernStudyVerse);
   btn.onclick=event=>{event.stopPropagation();openAuthorCommentary({...author,entryRoute:"quick"})};
   modernStudyCard.prepend(btn);
 };
 new MutationObserver(sync).observe(modernStudyCard,{childList:true});
})();
