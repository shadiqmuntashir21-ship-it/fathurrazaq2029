"""Convert the public cahyadsn/wilayah_boundaries SQL snapshots into GeoJSON.
Usage: python scripts/build-atlas-geometry.py /path/to/downloaded/sql
See data/geo/atlas/SOURCE.md. SQL is parsed as data, never executed.
"""
import sys, re, json, pathlib, collections, math
root=pathlib.Path(__file__).resolve().parents[1]
src=pathlib.Path(sys.argv[1])
out=root/'data/geo/atlas'
out.mkdir(parents=True,exist_ok=True)
regions={'72.01':'Banggai','72.02':'Poso','72.03':'Donggala','72.04':'Tolitoli','72.05':'Buol','72.06':'Morowali','72.07':'Banggai Kepulauan','72.08':'Parigi Moutong','72.09':'Tojo Una-Una','72.10':'Sigi','72.11':'Banggai Laut','72.12':'Morowali Utara','72.71':'Palu'}
source='https://github.com/cahyadsn/wilayah_boundaries'
edition='Salinan batas disederhanakan · Kepmendagri 2025'
def parse(f):
    return [(code,name.replace("''","'"),json.loads(p)) for code,name,_,__,p in re.findall(r"\('([\d.]+)','((?:[^']|'')*)',([^,]+),([^,]+),'(\[.*?\])'\)",f.read_text())]
def ring(points):
    result=[]
    for lat,lng in points:
        assert math.isfinite(lat) and math.isfinite(lng) and -5<lat<3 and 117<lng<126,(lat,lng)
        p=[round(lng,5),round(lat,5)]
        if not result or result[-1]!=p:result.append(p)
    if result and result[0]!=result[-1]:result.append(result[0])
    if len(set(map(tuple,result)))<3:return None
    return result
def geo(path):
    def ispoint(x):return isinstance(x,list) and len(x)==2 and all(isinstance(t,(int,float)) for t in x)
    # The upstream paths store Polygon rings or MultiPolygon polygons in lat/lng.
    if ispoint(path[0]):path=[[path]]
    elif ispoint(path[0][0]):path=[path]
    assert all(ispoint(r[0]) for poly in path for r in poly)
    polys=[]
    for poly in path:
        outer=ring(poly[0])
        if not outer:continue
        polys.append([outer]+[r for p in poly[1:] if (r:=ring(p))])
    assert polys
    return {'type':'Polygon','coordinates':polys[0]} if len(polys)==1 else {'type':'MultiPolygon','coordinates':polys}
def feature(props,p):return {'type':'Feature','properties':props,'geometry':geo(p)}
def write(path,features,**kw):
    assert features
    (out/path).write_text(json.dumps({'type':'FeatureCollection','source':source,'edition':edition,**kw,'features':features},ensure_ascii=False,separators=(',',':'))+'\n')
k=collections.defaultdict(list)
districts={}
for code,name,p in parse(src/'kec.sql'):
    assert code not in districts and code[:5] in regions
    districts[code]=name
    k[code[:5]].append(feature({'wadmkc':name,'kdcpum':code,'wadmkk':regions[code[:5]]},p))
assert len(districts)==177
v=collections.defaultdict(list)
seen=set()
for rc,name in regions.items():
    for code,n,p in parse(src/(rc+'.sql')):
        assert code not in seen and code[:8] in districts and code.startswith(rc+'.')
        seen.add(code)
        v[code[:8]].append(feature({'name':n,'code':code,'district_code':code[:8],'kind':'kelurahan' if code.split('.')[-1].startswith('1') else 'desa'},p))
    write('districts-'+rc+'.json',k[rc],region=name)
assert len(seen)==2017 and set(v)==set(districts)
for code,features in v.items():write('villages-'+code+'.json',features,district_code=code)
print(f'{len(regions)} regions, {len(districts)} districts, {len(seen)} villages')
# Publish one compressed bundle per regency, with all district and village shapes.
import gzip,base64
for rc in regions:
    df=out/('districts-'+rc+'.json')
    bundle={'districts':json.loads(df.read_text()),'villages':{}}
    for vf in sorted(out.glob('villages-'+rc+'.*.json')):
        bundle['villages'][vf.stem.split('-')[1]]=json.loads(vf.read_text())
    payload=gzip.compress(json.dumps(bundle,ensure_ascii=False,separators=(',',':')).encode(),mtime=0)
    (out/('region-'+rc+'.json')).write_text(json.dumps({'encoding':'gzip-base64','data':base64.b64encode(payload).decode()},separators=(',',':'))+'\n')
    df.unlink()
    for vf in out.glob('villages-'+rc+'.*.json'):vf.unlink()
