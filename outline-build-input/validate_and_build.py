import json, hashlib, pathlib, collections, re
P=pathlib.Path('.'); BASE='995e05e7aed0cef618d795b141e41c6ed30df9f8'
SHA='a3a648d85ce85bf0f7d2404769ebfcb73e6e3e3dd880eb8122b2d4d0318ff0e0'
expected=['1ba6a2644ec44a5e909e5ffcad2ca181941192aa4c57de1ced7ad24622d49780','6cae1925936b12e096381283e0f552d545f3f7a4f605bdb59eff0574f6d05b74','ea6806b82398c5df54e1e11bde2be323be59f5a53caa300d8850465126119adb','59771639df35f974e6495fec292a05dfeebd6c8224250d1a5d2bfd4511b92cc0','59254b22d750037e818bbf0cb0f609ed37296cf5a6a30bacf64aceae13e8e866','b3290c19824d600151fa8e773c6604b4e15dd45596ff414420b486049bd0a3ca']
sha256=lambda b:hashlib.sha256(b).hexdigest()
gitblob=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def write(p,d):
 b=(json.dumps(d,ensure_ascii=False,indent=2)+'\n').encode();p.write_bytes(b);return b
def read(p):return json.loads(p.read_bytes())
manifest=read(P/'api/v3/navigation-coverage/v1/manifest.json'); order=manifest['books']; snaps=manifest['chapter_snapshots']; assert len(order)==66
books={}; cur=None
for i,expected_sha in enumerate(expected,1):
 b=(P/f'outline-build-input/transfer-{i}.txt').read_bytes();assert sha256(b)==expected_sha,(i,sha256(b))
 for line in b.decode().splitlines():
  d=json.loads(line)
  if 'schema' in d:
   cur=d['book_code'];assert cur not in books and d['source_sha256']==SHA and d['translation_independent'] is True;d['nodes']=[];books[cur]=d
  else:
   assert cur and d['navigation']['book']==cur
   books[cur]['nodes'].append(d)
assert list(books)==order and sum(d['node_count'] for d in books.values())==3474
root=P/'api/outlines/v1';root.mkdir(parents=True,exist_ok=True)
catalog=read(root/'catalog.json'); assert catalog['source_sha256']==SHA
old_gen=(root/'genesis.json').read_bytes();assert json.loads(old_gen)==books['GEN']
chapter_evidence={}; statuses=collections.Counter(); report_books=[]; entries=[]; exceptions=[]
def point(id,code):
 if id is None:return None
 m=re.fullmatch(r'([A-Z0-9]{3})\.(\d+)\.(\d+)',id)
 if not m or m[1]!=code:return None
 return int(m[2]),int(m[3])
def valid(pt,code):
 if pt is None:return False
 ch,v=pt; key=f'{code}.{ch}'
 if key not in chapter_evidence:
  p=P/f'api/v3/snapshots/{snaps[code]}/index/{code}/{ch}.json'
  if not p.is_file():return False
  b=p.read_bytes();d=json.loads(b)
  assert d['canonical_chapter']==key and type(d['verse_count']) is int and d['verse_count']>0,(key,d.get('canonical_chapter'))
  chapter_evidence[key]={'verse_count':d['verse_count'],'git_blob_sha':gitblob(b),'path':str(p)}
 return 1<=v<=chapter_evidence[key]['verse_count']
for code,book in books.items():
 assert book['node_count']==len(book['nodes']); seen={}; counter=collections.Counter()
 for i,n in enumerate(book['nodes'],1):
  assert n['order']==i and n['id'] not in seen
  parent=n['parent_id'];assert (parent is None and n['depth']==0) or (parent in seen and n['depth']==seen[parent]['depth']+1)
  seen[n['id']]=n
  a=point(n['range']['start_verse_id'],code);b=point(n['range']['end_verse_id'],code)
  va=valid(a,code);vb=valid(b,code)
  status='canonical_index_verified' if va and vb and a<=b else ('unresolved_source_range' if b is None else 'unresolved_canonical_range')
  if status!='canonical_index_verified':
   exceptions.append({'book_code':code,'node_id':n['id'],'reference':n['reference'],'heading':n['heading'],'start_verse_id':n['range']['start_verse_id'],'end_verse_id':n['range']['end_verse_id'],'start_exists':va,'end_exists':vb,'status':status,'source_page':n['source']['pdf_page']})
  if code=='GEN':assert status==n['navigation']['status']
  else:n['navigation']['status']=status
  counter[status]+=1;statuses[status]+=1
 slug=book['book_name'].lower().replace(' ','-')
 for prefix,word in [('1-','first-'),('2-','second-'),('3-','third-')]:
  if slug.startswith(prefix):slug=word+slug[len(prefix):]
 path=slug+'.json'
 if code=='GEN':content=old_gen
 else:content=write(root/path,book)
 entries.append({'book_code':code,'book_name':book['book_name'],'path':path,'node_count':book['node_count'],'git_blob_sha':gitblob(content)})
 report_books.append({'book_code':code,'node_count':book['node_count'],'navigation_status_counts':dict(counter),'source_pages':book['source_pages'],'git_blob_sha':gitblob(content)})
assert (root/'genesis.json').read_bytes()==old_gen
catalog['books']=entries;catalog['coverage']={'available':66,'total':66}
write(root/'catalog.json',catalog)
report={'schema':'sotw-outline-validation/1.0.0','source_sha256':SHA,'reader_baseline':BASE,'status':'COMPLETE_EXTRACTION_CANONICAL_ENDPOINTS_CHECKED','scope':'Source fidelity and canonical chapter identity / verse bounds only; no editorial or theological review; active translation checked by existing reader on use. Unresolved printed ranges preserved and disabled.','book_count':66,'node_count':3474,'navigation_status_counts':dict(statuses),'canonical_chapter_indexes_checked':len(chapter_evidence),'chapter_index_evidence':chapter_evidence,'books':report_books,'unresolved_navigation':exceptions,'genesis_unchanged':True,'source_extraction':{'source_pdf_pages':131,'outline_pages':[3,131],'embedded_outline_uri_annotations':3386,'embedded_annotations_accounted_for':3386,'nodes_without_embedded_uri':89,'duplicate_uri_annotation':1,'source_indent_gaps':21,'repeated_printed_number_ids_disambiguated':11,'editorial_corrections':0,'input_transfer_sha256':expected}}
write(root/'validation.json',report)
print(json.dumps({k:report[k] for k in ['book_count','node_count','navigation_status_counts','canonical_chapter_indexes_checked','unresolved_navigation','genesis_unchanged']},ensure_ascii=False,indent=2))
