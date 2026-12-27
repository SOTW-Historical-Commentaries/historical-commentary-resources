"""Generate only from canonical Berean outline nodes."""
from pathlib import Path
import json
base=Path(__file__).resolve().parents[1]/'api/outlines/v1'
catalog=json.loads((base/'catalog.json').read_bytes())
rows=[]
for book in catalog['books']:
 data=json.loads((base/book['path']).read_bytes())
 code=book['book_code']
 assert data['book_code']==code and data['source_sha256']==catalog['source_sha256']
 assert len(data['nodes'])==book['node_count']
 for node in data['nodes']:
  nav=node['navigation']
  assert nav['status']=='canonical_index_verified' and nav['book']==code
  for side,key in [('','start'),('end_','end')]:
   assert node['range'][key+'_verse_id']=='.'.join(map(str,[code,nav[side+'chapter'],nav[side+'verse']]))
  rows.append([code,node['heading'],node['reference'],nav['chapter'],nav['verse']])
assert len(set(r[0] for r in rows))==66
Path(__file__).with_name('outline-search.json').write_text(json.dumps(rows,separators=(',',':'),ensure_ascii=False)+'\n')
print(len(rows))
