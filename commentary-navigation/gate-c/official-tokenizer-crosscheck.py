"""Official SDK cross-check of offline payload counts; never submits model calls."""
import argparse,hashlib,json,pathlib,tiktoken
p=argparse.ArgumentParser();p.add_argument("manifest",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args()
m=json.loads(a.manifest.read_text());enc=tiktoken.get_encoding("o200k_base")
want={r["request_id"]:r for r in m["records"]};seen=set();totals={"source_tokens":0,"input_tokens":0}
for shard in m["shards"]:
    for line in (a.out/"requests"/(shard["shard_id"]+".jsonl")).read_text().splitlines():
        r=json.loads(line);k=r["custom_id"];assert k in want and k not in seen;seen.add(k);b=r["body"];v=want[k]
        source=json.loads(b["input"])["reader_text"]
        schema=json.dumps(b["text"]["format"]["schema"],ensure_ascii=False,separators=(",",":"))
        count=lambda s:len(enc.encode_ordinary(s))
        sc=count(source);ic=count(b["instructions"])+count(b["input"])+count(schema)
        assert sc==v["source_tokens"] and ic==v["input_tokens"],(k,sc,ic,v["source_tokens"],v["input_tokens"])
        assert hashlib.sha256(line.encode()).hexdigest()==v["request_sha256"]
        totals["source_tokens"]+=sc;totals["input_tokens"]+=ic
assert seen==set(want) and totals["source_tokens"]==m["totals"]["source_tokens"] and totals["input_tokens"]==m["totals"]["input_tokens"]
report={"status":"PASS_OFFICIAL_SDK_ORDINARY_TEXT_CROSSCHECK","requests":len(seen),"tokenizer":enc.name,"totals":totals,"api_billing_measured":False}
try: report["sdk_version"]=tiktoken.__version__
except AttributeError: pass
s=json.dumps(report,sort_keys=True,indent=2)+"\n";q=a.out/"sdk-crosscheck.json"
if q.exists():assert q.read_text()==s
else:q.write_text(s)
print(s)
