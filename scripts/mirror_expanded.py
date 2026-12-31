"""Mirror verified compact catalogs only; retain exact data refs in the release."""
import gzip
import json
import os
from pathlib import Path
import subprocess
import sys

target=Path(sys.argv[1])/"data/expanded"
target.mkdir(parents=True,exist_ok=True)
branches=["mp40-index"]+[f"{prefix}-{i}" for prefix in ("mp-harmonic-data","mp40-data") for i in range(4)]
refs={}
for branch in branches:
    remote="https://github.com/TMM-Group/Phonon-Studio.git"
    try:
        result=subprocess.check_output(["git","ls-remote",remote,"refs/heads/"+branch],text=True,timeout=45).split()
        if not result: continue
        sha=result[0]
        path=target/(branch+".json.gz")
        subprocess.run(["curl","-fLsS","--retry","2","--max-time","60","-o",str(path),
                        f"https://raw.githubusercontent.com/TMM-Group/Phonon-Studio/{sha}/index.json.gz"],check=True)
        index=json.loads(gzip.decompress(path.read_bytes()))
        rows=index["rows"]
        index["revision"]=sha
        path.write_bytes(gzip.compress(json.dumps(index,separators=(",",":"),ensure_ascii=False).encode(),mtime=0))
        if not isinstance(rows,dict): raise ValueError("Invalid index")
        refs[branch]=sha
        print(branch,sha,len(rows),flush=True)
    except Exception as e:
        path=target/(branch+".json.gz")
        path.unlink(missing_ok=True)
        print("Unavailable",branch,str(e)[:180],flush=True)
(target/"revisions.json").write_text(json.dumps(refs,sort_keys=True))
if "GITHUB_OUTPUT" in os.environ:
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("refs="+json.dumps(refs,sort_keys=True,separators=(",",":")),file=f)
