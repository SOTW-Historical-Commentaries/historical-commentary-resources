"""Verify the retained Gate A ZIP; preselect held-out metadata, never generate editorial plans."""
import argparse, hashlib, json, pathlib, zipfile, collections
PIN="6cf36613ec7929e477bc3aa7e25c61332bdf9470"
ZIP_SHA="d7018f083a372e48fefc76d3d018c6ac38515bbd60e2bc091ee05b7ff28ccc19"
SEED="gate-c-heldout-v1-2026-12-08"
def sha(b): return hashlib.sha256(b).hexdigest()
def need(ok,msg):
    if not ok: raise ValueError(msg)
def key(r): return r["author"]+"|"+r["id"]
def band(n): return "under500" if n<500 else "500-1499" if n<1500 else "1500-2999" if n<3000 else "3000+"
def select(records, excluded):
    eligible=[r for r in records if key(r) not in excluded]
    chosen={}
    def pick(pool, reason):
        if not pool:return
        unseen=[r for r in pool if key(r) not in chosen]
        r=min(unseen or pool,key=lambda r:sha((SEED+"|"+reason+"|"+key(r)).encode()))
        chosen.setdefault(key(r),{"record":r,"strata":[]})["strata"].append(reason)
    groups=collections.defaultdict(list)
    for r in eligible:groups[r["author"]].append(r)
    for author,rows in sorted(groups.items()):
        for b in ["under500","500-1499","1500-2999","3000+"]:
            pick([r for r in rows if band(r["utf16"])==b],author+"|length|"+b)
        for flag in ["roman_candidate","numbered_candidate","title_markup_candidate","superscript_markup_candidate","multi_verse","projection_override"]:
            pick([r for r in rows if r.get(flag)],author+"|"+flag)
        pick([r for r in rows if r.get("paragraphs",0)>1],author+"|paragraphs")
        pick([r for r in rows if r["utf16"]<1500 and (r.get("roman_candidate") or r.get("numbered_candidate") or r.get("paragraphs",0)>1)],author+"|short-structured")
        pick([r for r in rows if r["utf16"]<500 and not any(r.get(f) for f in ["roman_candidate","numbered_candidate","title_markup_candidate","superscript_markup_candidate","projection_override"])],author+"|short-plain")
        if author=="jacob-lannom":
            for scope in sorted({r.get("scope_type") for r in rows if r.get("scope_type")}):
                pick([r for r in rows if r.get("scope_type")==scope],author+"|scope|"+scope)
    long=max(eligible,key=lambda r:r["utf16"])
    need(long["author"]=="keil-delitzsch" and long["utf16"]==112350,"long stress identity mismatch")
    chosen.setdefault(key(long),{"record":long,"strata":[]})["strata"].append("mandatory-long-stress")
    return sorted(chosen.values(),key=lambda x:key(x["record"]))
def main():
    p=argparse.ArgumentParser();p.add_argument("archive",type=pathlib.Path);p.add_argument("source",type=pathlib.Path);p.add_argument("replay",type=pathlib.Path);p.add_argument("output",type=pathlib.Path);a=p.parse_args()
    need(sha(a.archive.read_bytes())==ZIP_SHA,"archive byte hash mismatch")
    with zipfile.ZipFile(a.archive) as z:
        need(z.testzip() is None,"ZIP CRC failure")
        manifests=[n for n in z.namelist() if n.endswith("/manifest.json")]
        need(len(manifests)==2,"unexpected archive layout")
        for name in manifests:
            m=json.loads(z.read(name));need(m["baseline"]==PIN,"manifest pin mismatch")
            prefix=name.rsplit("/",1)[0]+"/"
            for f in m["files"]:
                b=z.read(prefix+f["name"]);need(len(b)==f["bytes"] and sha(b)==f["sha256"],"manifest hash mismatch "+f["name"])
        full=[n for n in manifests if n.endswith("full/manifest.json")]
        need(len(full)==1,"full manifest not found")
        records=json.loads(z.read(full[0].rsplit("/",1)[0]+"/records.json"))
    by={key(r):r for r in records};need(len(by)==len(records)==92016,"inventory mismatch")
    need(sum(r["words"] for r in records)==31446572,"word census mismatch")
    replay=json.loads(a.replay.read_text());need(replay["status"]=="PASS_REPLAY_TECHNICAL" and replay["baseline"]==PIN and replay["cases"]==19,"replay gate not passed")
    for r in replay["results"]:
        c=by[key(r)];need(r["reader_hash"]==c["text_sha256"] and r["record_hash"]==c.get("source_record_sha256"),"census replay identity mismatch")
        need(sha((a.source/c["path"]).read_bytes())==c["chapter_sha256"],"census source file hash mismatch")
    sample=select(records,{key(r) for r in replay["results"]})
    need(not any(key(x["record"]) in {key(r) for r in replay["results"]} for x in sample),"pilot leakage")
    result={"schema_version":1,"status":"HELDOUT_PRESELECTED_NOT_EVALUATED","baseline":PIN,"archive_sha256":ZIP_SHA,"seed":SEED,"inventory":len(records),"replay_census_matches":19,"sample_count":len(sample),"by_author":dict(collections.Counter(x["record"]["author"] for x in sample)),"sample":sample,"limitations":["Census signals are candidate features, not editorial decisions.","Source-apparatus and quotation strata need actual source inspection; flags are proxies.","No semantic evaluation, no paid calls, no production writes."]}
    content=(json.dumps(result,ensure_ascii=False,sort_keys=True,indent=2)+"\n").encode()
    if a.output.exists():need(a.output.read_bytes()==content,"nonidentical restart")
    else:
        a.output.parent.mkdir(parents=True,exist_ok=True);tmp=a.output.with_suffix(".tmp");tmp.write_bytes(content);tmp.replace(a.output)
    print(json.dumps({k:result[k] for k in ["status","inventory","replay_census_matches","sample_count","by_author"]}))
if __name__=="__main__":main()
