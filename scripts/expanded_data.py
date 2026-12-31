"""Publish checked harmonic data from the two explicitly licensed v1 releases.
Only compact path frequencies and primitive cells are mirrored, never raw archives.
MP40 workflow labels are kept distinct from our recomputed bands.
"""
import argparse
import csv
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile
import urllib.request
import math
import collections

ZENODO = "https://zenodo.org/records/20196565/files/"
SCI = "https://china.scidb.cn/download?fileId="
MP40_META = ("56bc7d72f08aaa77cf56ce31e320194b", "700b148d67aeb03a0cd1f0b6607435cc")
MP40_SHARDS = [
    ("a071b32fdac390701940fc55afdaba3e", "e91295d13c343f4e730a054c6127e6f5"),
    ("ebb2e6ce5e2fda21f0e09dfa25ea82d5", "2c82d2e840269c7f927627f92ae51486"),
    ("13bd3b57cabeccdbbecd01c7ad553090", "daff9e9ea6011e2e87e19499a9a2099c"),
    ("0bf6633e2a27bd015cd895bff1daec16", "eb4baf6077a3268742b6cea124ce5e80"),
]
NOTICES = {
    "mph": "Materials Project Phonon v1.1, https://doi.org/10.5281/zenodo.20196565. DFT harmonic force constants (pheasy).",
    "mp40": "Wen-Kao Li, PhononBench-MP40 V1, https://doi.org/10.57760/sciencedb.38735; https://doi.org/10.1088/1674-1056/ae843f. MatterSim-v1.0.0-5M MLP.",
}
def download(url, target, digest, algorithm="sha256", size=None):
    subprocess.run(["curl","-fLsS","--retry","3","--connect-timeout","30","--max-time","5400","--proto","=https","-o",str(target),url],check=True)
    with target.open("rb") as f:
        if hashlib.file_digest(f, algorithm).hexdigest() != digest:
            raise ValueError("Checksum mismatch: " + url)
    if size is not None and target.stat().st_size != size:
        raise ValueError("Size mismatch: " + url)

def gz(path, data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(gzip.compress(json.dumps(data, separators=(",",":"),ensure_ascii=False,allow_nan=False).encode(),compresslevel=5,mtime=0))

def make_payload(types, pos, lattice, q, segments, labels, frequencies, *, distances=None):
    import numpy as np
    f = np.asarray(frequencies,dtype=float)
    q = np.asarray(q,dtype=float)
    p = np.asarray(pos,dtype=float)
    a = np.asarray(lattice,dtype=float)
    if (not len(types) or f.shape != (len(q),3*len(types)) or q.ndim != 2 or q.shape[1]!=3
        or p.shape!=(len(types),3) or a.shape!=(3,3) or abs(np.linalg.det(a))<1e-9
        or sum(segments)!=len(q) or min(segments)<2 or not all(np.isfinite(x).all() for x in (f,q,p,a))):
        raise ValueError("Invalid band/cell dimensions")
    ends = []
    start = 0
    for i,n in enumerate(segments):
        if i<len(labels):
            for j,label in zip((start,start+n-1),labels[i]):
                if label: ends.append([j,str(label)])
        start+=n
    # Original q samples, path segments, and signs; 8 decimal THz display precision.
    out = {"expandedBands":{"q":q.tolist(),"segments":list(map(int,segments)), "labels":ends,
          "frequencyTHz":f.round(8).tolist()},
          "cell":{"types":list(types),"pos":p.tolist(),"lattice":a.tolist()}}
    if distances is not None:
        x=np.asarray(distances,dtype=float)
        if x.shape!=(len(q),) or not np.isfinite(x).all() or (np.diff(x)<-1e-7).any():
            raise ValueError("Invalid source distances")
        out["expandedBands"]["x"]=x.tolist()
    return out,float(f.min())

def mp_bands(body):
    import yaml
    # Parse the actual Phonopy band YAML, not an assumed summary or plot.
    obj=yaml.load(gzip.decompress(body),Loader=getattr(yaml,"CSafeLoader",yaml.SafeLoader))
    points=obj["points"]
    phonons=obj["phonon"]
    segments=obj["segment_nqpoint"]
    labels=obj.get("labels",[])
    if not labels:
        start=0
        for n in segments:
            labels.append([phonons[start].get("label"),phonons[start+n-1].get("label")])
            start+=n
    return make_payload([p["symbol"] for p in points],[p["coordinates"] for p in points],obj["lattice"],
        [p["q-position"] for p in phonons],segments,labels,[[b["frequency"] for b in p["band"]] for p in phonons],
        distances=[p["distance"] for p in phonons])

def group(payload):
    import spglib
    import ase.data
    c=payload["cell"]
    result=spglib.get_symmetry_dataset((c["lattice"],c["pos"],[ase.data.atomic_numbers[x] for x in c["types"]]),symprec=1e-3)
    return int(result.number) if result else 0

def mp_archive(raw, out, archive, expected):
    rows={}
    current=None
    pair={}
    def materials():
        nonlocal current,pair
        with tarfile.open(raw,"r:*") as tar:
            for m in tar:
                match=re.fullmatch(r"(?:.*/)?mp-(\d+)/06_harmonic_phonons/(summary.json.gz|band_setyawan_curtarolo.yaml.gz|band_hinuma.yaml.gz|band_latimer_munro.yaml.gz)",m.name)
                if not m.isfile() or not match: continue
                ident,name=match.groups()
                if current is not None and ident!=current:
                    yield current,pair
                    pair={}
                current=ident
                pair[name]=tar.extractfile(m).read()
            if current is not None: yield current,pair
    for ident,pair in materials():
        try:
            meta=json.loads(gzip.decompress(pair["summary.json.gz"]))
            if str(meta.get("mp_id", "")) != "mp-"+ident: raise ValueError("Summary ID mismatch")
            formula=str(meta["formula_pretty"])
            sg=int(meta.get("symmetry",{}).get("number",0) or 0)
            path=""
            minimum=None
            original=archive
            for name in ("band_setyawan_curtarolo.yaml.gz","band_hinuma.yaml.gz","band_latimer_munro.yaml.gz"):
                if name not in pair: continue
                try:
                    data,minimum=mp_bands(pair[name])
                    from ase.formula import Formula
                    counts=Formula(formula).count()
                    geom=collections.Counter(data["cell"]["types"])
                    if set(counts)!=set(geom) or len({geom[k]/v for k,v in counts.items()})!=1:
                        raise ValueError("Formula mismatch")
                    path="bands/"+ident+".json.gz"
                    gz(out/path,data)
                    sg=group(data) or sg
                    original=archive+" / mp-"+ident+"/"+name
                    break
                except Exception as e:
                    print("Rejected band",ident,name,str(e)[:140],flush=True)
                    minimum=None;path=""
            rows[ident]=[formula,sg,minimum,path,original,""]
        except Exception as e: print("Rejected metadata",ident,str(e)[:160],flush=True)
    print("MP",archive,"indexed",len(rows),"of expected",expected,"bands",sum(bool(r[3]) for r in rows.values()),flush=True)
    return rows

def mp40_metadata(raw):
    with tarfile.open(raw,"r:gz") as tar:
        f=tar.extractfile("tables/phononbench_mp40_completed.csv")
        rows={}
        for r in csv.DictReader(io.TextIOWrapper(f,encoding="utf-8-sig")):
            name=r["structure_name"]
            path=r["yaml_relative_path"]
            hit=re.fullmatch(r"mp-(?:mp-)?(\d+)",r["source_id"])
            # Keep source IDs even if a nonstandard source key occurs; don't conflate variants.
            ident=hit[1] if hit else re.sub(r"[^a-zA-Z0-9_-]","_",r["source_id"])
            if ident in rows:
                ident+="-"+hashlib.sha256(name.encode()).hexdigest()[:12]
            if not re.fullmatch(r"[\w-]+",ident) or not re.search(r"resume_le40_gpu[0-3]/",path) or Path(path).stem!=name:
                raise ValueError("Invalid MP40 identity or path")
            label=r["completed_label"]
            if label not in ("Stable","completed-phonon unStable"):
                raise ValueError("Unexpected stability label "+label)
            rows[ident]=[r["formula"],int(r["space_group"]),None,"",path,label]
        if len(rows)!=46899: raise ValueError(f"Expected 46,899 completed entries, got {len(rows)}")
    return rows

def mp40_bands(raw, out, metadata, shard, limit, *, skip=(), checkpoint=None):
    import numpy as np
    import phonopy
    from phonopy.phonon.band_structure import get_band_qpoints_by_seekpath
    lookup={Path(row[4]).name:(ident,row) for ident,row in metadata.items() if f"resume_le40_gpu{shard}/" in row[4]}
    rows={}
    processed=set(skip)
    completed=0
    with tempfile.TemporaryDirectory() as d, tarfile.open(raw,"r:gz") as tar:
        tmp=Path(d)/"input.yaml"
        for m in tar:
            if not m.isfile() or Path(m.name).name not in lookup: continue
            ident,row=lookup[Path(m.name).name]
            if ident in processed: continue
            try:
                tmp.write_bytes(tar.extractfile(m).read())
                ph=phonopy.load(tmp)
                if ph.force_constants is None: raise ValueError("Missing force constants")
                bands,labels,connections=get_band_qpoints_by_seekpath(ph.primitive,npoints=101,is_const_interval=True)
                ph.run_band_structure(bands,path_connections=connections,labels=labels,is_legacy_plot=False)
                b=ph.get_band_structure_dict()
                # Phonopy labels are one per connected endpoint, two at discontinuities.
                pairs=[]; j=0
                for i in range(len(bands)):
                    pairs.append([labels[j],labels[j+1]])
                    j+=1 if connections[i] else 2
                p=ph.primitive
                payload,minimum=make_payload(p.symbols,p.scaled_positions,p.cell,
                    np.concatenate(b["qpoints"]),[len(q) for q in b["qpoints"]],pairs,np.concatenate(b["frequencies"]))
                path="bands/"+ident+".json.gz"
                gz(out/path,payload)
                rows[ident]=[row[0], row[1], minimum,path,row[4],row[5]]
                processed.add(ident); completed+=1
                if completed%100==0: print("MP40 shard",shard,completed,flush=True)
                if checkpoint and len(rows)>=300:
                    checkpoint(rows)
                    rows={}
                if limit and completed>=limit: break
            except Exception as e: print("Rejected",ident,str(e)[:160],flush=True)
    print("MP40 shard",shard,"converted",completed,"total verified",len(processed),"of",len(lookup),flush=True)
    return rows, len(processed)==len(lookup)

def git(*args,env=None,raw=False,check=True):
    p=subprocess.run(["git",*args],stdout=subprocess.PIPE,check=check,env=env)
    return p.stdout if raw else p.stdout.decode().strip() if check else p.returncode

def publish(out, branch, updates, done, kind):
    ref="refs/heads/"+branch
    old=git("ls-remote","origin",ref)
    parent=None
    if old:
        git("fetch","-q","--no-tags","--depth=1","--filter=blob:none","origin",ref)
        parent=git("rev-parse","FETCH_HEAD")
    index={"rows":{},"done":[]}
    if parent: index=json.loads(gzip.decompress(git("show",parent+":index.json.gz",raw=True)))
    index["rows"].update(updates)
    index["done"]=sorted(set(index["done"])|set(done))
    gz(out/"index.json.gz",index)
    (out/"README.md").write_text("# Phonon Studio data mirror\n\n"+NOTICES[kind]+"\n\nCC BY 4.0: https://creativecommons.org/licenses/by/4.0/. Derived band frequencies and structures; no eigenvectors. Path data retain original q samples (MP) or reconstruct via Phonopy from original force constants (MP40). No new DFT or MLP force calculations.\n")
    with tempfile.TemporaryDirectory() as tmp:
        env=dict(os.environ,GIT_INDEX_FILE=tmp+"/index",GIT_WORK_TREE=str(out.resolve()))
        git("read-tree",parent or "--empty",env=env)
        git("add","--","README.md","index.json.gz",env=env)
        if (out/"bands").exists(): git("add","--ignore-removal","--","bands",env=env)
        # Check every indexed band actually exists. Recover files from earlier
        # commits if a previous data publisher dropped old worktree paths.
        required={r[3] for r in index["rows"].values() if r[3]}
        present=set(git("ls-files",env=env).splitlines())
        missing=required-present
        if missing and parent:
            git("fetch","-q","--no-tags","--depth=200","--filter=blob:none","origin",ref)
            for old_commit in git("rev-list","FETCH_HEAD").splitlines():
                for line in git("ls-tree","-r",old_commit,"bands").splitlines():
                    info,path=line.split("\t",1)
                    if path in missing:
                        mode,typ,sha=info.split()
                        git("update-index","--add","--cacheinfo",f"{mode},{sha},{path}",env=env)
                        missing.remove(path)
                if not missing: break
        if missing: raise ValueError(f"Index references {len(missing)} missing files; refusing to publish.")
        tree=git("write-tree",env=env)
        sha=git("commit-tree",tree,*(["-p",parent] if parent else []),"-m",f"{kind}: {len(index['rows'])} verified records",env=env)
        git("push","origin",sha+":"+ref)
    print("Published",branch,sha,len(index["rows"]),flush=True)

def already(branch):
    ref="refs/heads/"+branch
    if not git("ls-remote","origin",ref): return set()
    git("fetch","-q","--no-tags","--depth=1","--filter=blob:none","origin",ref)
    return set(json.loads(gzip.decompress(git("show","FETCH_HEAD:index.json.gz",raw=True)))["done"])

def main():
    p=argparse.ArgumentParser()
    p.add_argument("kind",choices=["mph","mp40-meta","mp40"])
    p.add_argument("--shard",type=int,default=0)
    p.add_argument("--seed",action="store_true",help="MP: small archives; MP40: first 30 valid records per shard")
    p.add_argument("--limit",type=int,default=0,help="MP: max archive count this run")
    p.add_argument("--repair",action="store_true",help="Verify and recover indexed band paths without re-downloading")
    a=p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp); out=root/"out"; out.mkdir()
        raw=root/"archive"
        if a.repair:
            branch=("mp-harmonic-data-" if a.kind=="mph" else "mp40-data-")+str(a.shard)
            if git("ls-remote","origin","refs/heads/"+branch): publish(out,branch,{},[],"mph" if a.kind=="mph" else "mp40")
            return
        if a.kind=="mph":
            manifest=root/"manifest.tsv"
            download(ZENODO+"manifest.tsv?download=1",manifest,"1d823421f74dcdab9980bce97a4c5e5d","md5")
            files=list(csv.DictReader(manifest.open(),delimiter="\t"))
            files.sort(key=lambda f:int(f["size_bytes"]))
            branch="mp-harmonic-data-"+str(a.shard)
            done=already(branch)
            n=0
            for i,f in enumerate(files):
                name=f["tarball"]; size=int(f["size_bytes"])
                if i%4!=a.shard or name in done or (a.seed and size>50_000_000): continue
                if not re.fullmatch(r"mp_\d+-\d+\.tar",name): raise ValueError(name)
                download(ZENODO+name+"?download=1",raw,f["sha256"],size=size)
                rows=mp_archive(raw,out,name,int(f["mp_id_count"]))
                if not rows:
                    print("No verified records in",name,flush=True)
                    raw.unlink()
                    continue
                publish(out,branch,rows,[name],"mph")
                import shutil
                shutil.rmtree(out/"bands",ignore_errors=True)
                raw.unlink()
                n+=1
                if a.limit and n>=a.limit: break
        else:
            meta=root/"metadata.tar.gz"
            download(SCI+MP40_META[0],meta,MP40_META[1],"md5")
            records=mp40_metadata(meta)
            if a.kind=="mp40-meta":
                publish(out,"mp40-index",records,["metadata"],"mp40")
            else:
                branch="mp40-data-"+str(a.shard)
                if "complete" in already(branch): return
                ident,md5=MP40_SHARDS[a.shard]
                download(SCI+ident,raw,md5,"md5")
                skip=set()
                if git("ls-remote","origin","refs/heads/"+branch):
                    git("fetch","-q","--no-tags","--depth=1","--filter=blob:none","origin","refs/heads/"+branch)
                    skip=set(json.loads(gzip.decompress(git("show","FETCH_HEAD:index.json.gz",raw=True)))["rows"])
                def checkpoint(rows):
                    publish(out,branch,rows,[],"mp40")
                    import shutil
                    shutil.rmtree(out/"bands",ignore_errors=True)
                rows,complete=mp40_bands(raw,out,records,a.shard,30 if a.seed else 0,skip=skip,checkpoint=checkpoint)
                if not rows and not skip and not complete: raise ValueError("No verified MP40 bands")
                publish(out,branch,rows,["complete"] if complete else [],"mp40")

if __name__=="__main__": main()
