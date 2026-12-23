"""Refresh the compact source index. Only individual selected records are fetched by the app."""
from pathlib import Path
from urllib.request import urlopen
import re, json, gzip
BASE = "https://henriquemiranda.github.io/phononwebsite/data/"
def fetch(path):
    with urlopen(BASE+path,timeout=45) as response:
        return json.load(response)
def build(mp, ph):
    records = [[str(e['id']),re.sub(r'(?<![0-9])1(?![0-9])','',e['name']),'MP'] for e in mp]
    records += [[str(e['id']),e['name'],'DB'] for e in ph if e['file']==f"mp-{e['id']}.json.gz"]
    print(len(records))
    with gzip.open(Path(__file__).resolve().parents[1]/'public/data/index.json.gz','wt') as out:
        json.dump(records,out,separators=(',',':'))
if __name__ == '__main__':
    build(fetch('mpdb/models.json'),fetch('phonondb2017/models.json'))


def phonix(rows):
    with gzip.open(OUT/'phonix.json.gz','wt') as out:
        json.dump([[r['public_id'][3:],r['calc_type']] for r in rows],out,separators=(',',':'))


OUT = Path(__file__).resolve().parents[1]/'public/data'
if __name__ == '__main__':
    from csv import DictReader
    from io import TextIOWrapper
    with urlopen('https://phonix-db.org/ver2026.03.28.1/tar/manifest.csv',timeout=90) as response:
        phonix(DictReader(TextIOWrapper(response)))
