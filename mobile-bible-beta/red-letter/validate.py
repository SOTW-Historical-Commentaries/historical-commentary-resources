"""Run python validate.py /path/to/archives-and-checkouts. Only writes display offsets."""
import hashlib,json,re,sys,zipfile
from pathlib import Path
if not __debug__: raise RuntimeError('Validation requires assertions enabled')
root=Path(sys.argv[1])
out=Path(__file__).parent
def sha(data):return hashlib.sha256(data).hexdigest()
def parse(src,bsb):
    # Mirror the two source builders' treatment of notes, headings and word wrappers.
    src=re.sub(r'\\f\s*\+.*?\\f\*','',src,flags=re.S)
    if not bsb:
        src=re.sub(r'\\\+?w\s+([^|\\]*?)\|[^\\]*?\\\+?w\*',r'\1',src)
        src='\n'.join(l for l in src.splitlines() if re.match(r'^\\(?:c|v|q1|p)\s',l))
    chunks=re.split(r'\\c[ \t]+(\d+)\b',src)[1:]
    for c,body in zip(chunks[::2],chunks[1::2]):
        vs=re.split(r'\\v[ \t]+(\d+)\b',body)[1:]
        vs[1]="".join(re.findall(r"\\\+?wj\*?",body.split("\\v",1)[0]))+vs[1]
        for v,raw in zip(vs[::2],vs[1::2]):
            if bsb:
                raw=re.sub(r'(?m)^[ \t]*\\(?:s\d*|r|d|ms|mr|qa|mt\d*|toc\d*|h|id|usfm)\b[^\r\n]*',' ',raw)
            raw=re.sub(r'\\\+?(?:nd|tl|em|bd|it|add)\*?','',raw)
            raw=re.sub(r'\\(?:p|pmo|pm|pc|q\d*|qr|li\d*|b)\b',' ',raw)
            yield int(c),int(v),raw
def build(edition,filename,digest,total):
    src=(root/filename).read_bytes()
    assert sha(src)==digest
    z=zipfile.ZipFile(root/filename)
    books={}
    for n in z.namelist():
        if n.endswith('.usfm'):
            s=z.read(n).decode('utf-8-sig')
            books[s.split()[1]]=s
    chapters={};overlay={};seen=set();opens=closes=supplied=0
    for f in (root/edition.lower()/'data'/edition.lower()).glob('*/chapters/*.json'):
        obj=json.loads(f.read_text());key=(obj['book_code'],obj['chapter'])
        assert obj['edition_id']==edition and key not in chapters
        chapters[key]=obj['verses']
    assert len(chapters)==1189 and len({k[0] for k in chapters})==66
    for code in sorted({k[0] for k in chapters}):
        on=False
        for c,v,raw in parse(books[code],edition=='BSB'):
            ref=f'{code}.{c}.{v}'
            row=next(r for r in chapters[code,c] if r['verse']==v)
            assert ref not in seen and (row['id'],row['edition_verse_id'])==(ref,edition+':'+ref)
            seen.add(ref)
            text=''.join(s['text'] for s in row['spans'])
            supplied+=sum(s['kind']=='supplied' for s in row['spans'])
            assert len(text)==len(text.encode('utf-16-le'))//2
            ranges=[];cursor=0;start=None
            for token in re.findall(r'\\\+?wj\*?|\S',raw):
                if token.startswith('\\'):
                    assert len(token)>1 and on==token.endswith('*'),(ref,token)
                    on=not on
                    opens+=on;closes+=not on
                    if start is not None:ranges.append([start,cursor]);start=None
                    continue
                while cursor<len(text) and text[cursor].isspace():cursor+=1
                assert text[cursor:cursor+1]==token,(ref,cursor,raw[:140],text[:140])
                if on and start is None:start=cursor
                cursor+=1
            if start is not None:ranges.append([start,cursor])
            assert cursor==len(text) and ' '.join(re.sub(r'\\\+?wj\*?','',raw).split())==text,ref
            cuts=[0]+[x for pair in ranges for x in pair]+[len(text)]
            assert cuts==sorted(cuts) and ''.join(text[a:b] for a,b in zip(cuts,cuts[1:]))==text
            if ranges:overlay.setdefault(f'{code}.{c}',{})[str(v)]=ranges
        assert not on,code
    assert len(seen)==sum(map(len,chapters.values())),[r["id"] for rows in chapters.values() for r in rows if r["id"] not in seen][:10]
    print(edition,len(seen),'verified verses',supplied,'supplied spans',opens,closes,'WJ',sum(map(len,overlay.values())),'red verses',flush=True)
    assert opens==closes==total
    for key,ranges in list(overlay.items()):
        code,c=key.split('.')
        payload=[[r['id'],r['edition_verse_id'],[[s['kind'],s['text']] for s in r['spans']]] for r in chapters[code,int(c)]]
        overlay[key]=[sha(json.dumps(payload,ensure_ascii=False,separators=(',',':')).encode()),ranges]
    return json.dumps(overlay,sort_keys=True,separators=(',',':'))+'\n'
results={'BSB':build('BSB','bsb_usfm.zip','f0c56438eb89c98e8f62c5c00461e25cc35b098ad5b179bc350cede759ee5f87',1420),
'KJV1769':build('KJV1769','eng-kjv2006_usfm.zip','ce1f526c64c2376f407308c2c23cb2d2fb58efaf5296327d2d8e408c3700650d',2038)}
for edition,data in results.items():(out/(edition+'.json')).write_text(data)
