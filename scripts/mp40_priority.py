from expanded_data import *
from concurrent.futures import ThreadPoolExecutor
import sys,re,zlib
def getpart(i,start,end):
    path=Path(f"{i}-{start}.part")
    subprocess.run(["curl","-fsSL","--proto","=https","--retry","5","--retry-delay","65","--connect-timeout","20","--max-time","600","--range",f"{start}-{end}","--max-filesize",str(end-start+1),"-D",str(path)+".hdr","-o",str(path),SCI+MP40_SHARDS[i][0]],check=True)
    header=Path(str(path)+".hdr").read_text()
    m=re.search(fr'content-range:\s*bytes {start}-{end}/(\d+)',header,re.I)
    if path.stat().st_size!=end-start+1 or not m: raise ValueError("Bad range")
    return path,int(m[1])

def subset(src, target, shard, meta, requested=None):
    kept=set()
    count=0
    lookup={Path(r[4]).name:(k,r) for k,r in meta.items() if f"resume_le40_gpu{shard}/" in r[4]}
    with tarfile.open(target,"w:gz",compresslevel=1) as dst,tarfile.open(fileobj=src, mode="r|*") if isinstance(src,io.BytesIO) else tarfile.open(src,"r|*",bufsize=512*1024) as tar:
        for m in tar:
            if not m.isfile() or Path(m.name).name not in lookup: continue
            ident,row=lookup[Path(m.name).name]
            if not m.name.endswith("/"+row[4]):continue
            count+=1
            if requested is not None and ident not in requested:continue
            if requested is None and m.offset_data+m.size>len(src.getbuffer()):break
            stream=tar.extractfile(m)
            b=stream.read()
            if len(b)!=m.size or not b.startswith(b"phonopy:") or b"\nforce_constants:" not in b:continue
            print("IFC",ident,m.size,hashlib.sha256(b).hexdigest(),flush=True)
            kept.add(ident);dst.addfile(m,io.BytesIO(b))
            if len(kept)>=40 and requested is None:break
    print("Matched",len(kept),"of",count,"including Sm","69" in kept,flush=True)

def make_sample(i):
    path,size=getpart(i,0,24*1024**2-1)
    print("Size",i,size)
    stream=io.BytesIO(zlib.decompressobj(31).decompress(path.read_bytes()))
    subset(stream,f"selected-{i}.tgz",i,metadata)

def complete():
    step=128*1024**2
    path,size=getpart(0,0,step-1)
    print("Size",size)
    h=hashlib.md5()
    with ThreadPoolExecutor(3) as pool, open("worker0.tgz","wb") as f:
        def append(p):
            b=p.read_bytes();h.update(b);f.write(b);p.unlink()
        append(path)
        for j,(p,total) in enumerate(pool.map(lambda s:getpart(0,s,min(s+step,size)-1),range(step,size,step))):
            assert total==size
            append(p)
            if j%2==0:print(f.tell(),"of",size,flush=True)
    print("MD5",h.hexdigest())
    if h.hexdigest()!=MP40_SHARDS[0][1]: raise ValueError("Invalid archive MD5")
    ids={k for k,row in metadata.items() if k.isdecimal() and (int(k)<400 or row[0] in ("BaTiO3","SrTiO3","PbTiO3","BiFeO3","KNbO3","Al2O3","GaN","Si","Ge","GaAs","Sm","YCuTe2","LiNbO3","MgO"))}
    subset("worker0.tgz","selected-0.tgz",0,metadata,ids)

download(SCI+MP40_META[0],Path("meta.tgz"),MP40_META[1],"md5")
metadata=mp40_metadata("meta.tgz")
sample="--sample" in sys.argv
if sample:
    with ThreadPoolExecutor(4) as pool:list(pool.map(make_sample,range(4)))
else:complete()
out=Path("out");out.mkdir(exist_ok=True)
rows={}
for shard in (range(4) if sample else [0]):
    chunk,_=mp40_bands(f"selected-{shard}.tgz",out,metadata,shard,0)
    rows.update(chunk)
if not rows: raise ValueError("No spectra")
if not sample:print("Sm result:",rows.get("69"))
publish(out,"mp40-priority",rows,[],"mp40")
