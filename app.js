'use strict';
const names=['Banggai','Banggai Kepulauan','Banggai Laut','Buol','Donggala','Morowali','Morowali Utara','Parigi Moutong','Poso','Sigi','Tojo Una-Una','Tolitoli','Palu'];
const $=id=>document.getElementById(id),svg=$('geo'),list=$('region-list'),detail=$('detail'),msg=$('map-message'),ns='http://www.w3.org/2000/svg';
const normalize=s=>String(s||'').toLowerCase().replace(/^(kabupaten|kab\.?|kota)\s+/,'').replace(/[^a-z]/g,'');
const format=n=>n==='Palu'?'Kota Palu':'Kabupaten '+n;
let selected='',activeRegion='',activeDistrict='',activeDistrictCode='',provinceData=null,districtData=null,villageData=null,zoom=1,pan=[0,0],request=0,rows=names.map(name=>({name,type:name==='Palu'?'Kota':'Kabupaten'}));
const cache=new Map();
function el(tag,value,cls){const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n}
function renderList(){const q=$('search').value.toLowerCase();list.replaceChildren();for(const row of rows.filter(r=>r.name.toLowerCase().includes(q))){const b=el('button','','region-row'+(selected===row.name?' selected':''));b.type='button';b.append(el('span',row.name),el('small',row.type));b.addEventListener('click',()=>select(row.name));list.append(b)}if(!list.children.length)list.append(el('p',rows.length?'Wilayah tidak ditemukan.':'Peta sedang disiapkan.'))}
function selectedType(row){return activeDistrict?(row?.type==='Desa'||row?.type==='Kelurahan'?row.type:'Desa/Kelurahan'):activeRegion?'Kecamatan':row?.type||'Wilayah'}
function select(name,fromMap=false){selected=name;const workspace=document.querySelector('.workspace');if(fromMap&&workspace.classList.contains('expanded')){workspace.classList.remove('expanded');$('expand-map').setAttribute('aria-expanded','false');$('expand-map').setAttribute('aria-label','Perluas peta');$('expand-map').textContent='⤢';}renderList();svg.querySelectorAll('path[data-name]').forEach(p=>{p.classList.toggle('selected',p.dataset.name===name);p.setAttribute('aria-pressed',String(p.dataset.name===name))});const row=rows.find(r=>r.name===name);const title=activeDistrict?selectedType(row)+' '+name:activeRegion?'Kecamatan '+name:format(name);detail.replaceChildren(el('span','PROFIL WILAYAH','eyebrow'),el('h3',title),el('p',activeDistrict?activeDistrict+', '+format(activeRegion):activeRegion?format(activeRegion)+', Sulawesi Tengah':'Provinsi Sulawesi Tengah'));detail.dataset.selected='true';if(row?.code)detail.append(el('span','Kode administratif: '+row.code,'detail-meta'));if(!activeRegion){const b=el('button','Jelajahi kecamatan →','primary');b.type='button';b.onclick=()=>openDistrict(name);detail.append(b)}else if(!activeDistrict){const b=el('button','Jelajahi desa/kelurahan →','primary');b.type='button';b.disabled=!/^72\.\d{2}\.\d{2}$/.test(row?.code||'');b.onclick=()=>openVillage(name,row.code);detail.append(b);if(b.disabled)detail.append(el('p','Kode kecamatan belum tersedia.'))}else{detail.append(el('span',villageData?.edition||'Referensi administratif','detail-meta'))}document.dispatchEvent(new Event('territory-selection'));}
function resetDetail(){delete detail.dataset.selected;detail.replaceChildren(el('span','PROFIL WILAYAH','eyebrow'),el('h3','Pilih wilayah'),el('p',activeDistrict?'Pilih desa/kelurahan pada peta atau daftar.':activeRegion?'Pilih kecamatan untuk menjelajahi desa/kelurahan.':'Pilih kabupaten atau kota untuk menjelajahi kecamatannya.'))}
// Presentation fits the geographic bounds while preserving the map projection.
let mapBounds={x:0,y:0,w:800,h:540};
let viewportFrame=0;
function viewport(animate=false){
 const b=document.body.classList.contains('presentation')?mapBounds:{x:0,y:0,w:800,h:540};
 const w=b.w/zoom,h=b.h/zoom,dx=(b.w-w)/2,dy=(b.h-h)/2;
 pan=[Math.max(-dx,Math.min(dx,pan[0])),Math.max(-dy,Math.min(dy,pan[1]))];
 const target=[b.x+dx+pan[0],b.y+dy+pan[1],w,h];
 cancelAnimationFrame(viewportFrame);
 if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches){svg.setAttribute('viewBox',target.join(' '));return}
 const box=svg.viewBox.baseVal,start=[box.x,box.y,box.width,box.height],time=performance.now();
 function step(now){const t=Math.min(1,(now-time)/360),ease=1-Math.pow(1-t,3);svg.setAttribute('viewBox',target.map((v,i)=>start[i]+(v-start[i])*ease).join(' '));if(t<1)viewportFrame=requestAnimationFrame(step)}
 viewportFrame=requestAnimationFrame(step);
}
function resetView(){zoom=1;pan=[0,0];viewport()}
function renderMap(features,isDistrict,isVillage=false){const polys=f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;const valid=features.filter(f=>f.geometry&&['Polygon','MultiPolygon'].includes(f.geometry.type));if(!valid.length)throw Error('Geometri kosong');let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const f of valid)for(const poly of polys(f))for(const ring of poly)for(const p of ring){if(!Number.isFinite(p[0])||!Number.isFinite(p[1]))continue;x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}if(!(x1>x0&&y1>y0))throw Error('Batas tidak valid');const scale=Math.min(718/((x1-x0)*Math.cos((y0+y1)/2*Math.PI/180)),460/(y1-y0)),cos=Math.cos((y0+y1)/2*Math.PI/180),dx=(800-(x1-x0)*scale*cos)/2,dy=(540-(y1-y0)*scale)/2;
const mapW=(x1-x0)*scale*cos,mapH=(y1-y0)*scale;
const padX=Math.max(6,mapW*0.035),padY=Math.max(6,mapH*0.035);
mapBounds={x:dx-padX,y:dy-padY,w:mapW+2*padX,h:mapH+2*padY};
const pxy=p=>[(p[0]-x0)*scale*cos+dx,(y1-p[1])*scale+dy];svg.replaceChildren();let found=new Map(),labels=[];for(const f of valid){const props=f.properties||{};const raw=isVillage?props.name:isDistrict?(props.wadmkc||props.namobj):(props.WADMKK||props.NAMOBJ);const name=isDistrict||isVillage?String(raw||'').trim():names.find(n=>normalize(n)===normalize(raw));if(!name)continue;const kind=isVillage?(props.kind==='desa'?'Desa':props.kind==='kelurahan'?'Kelurahan':'Desa/Kelurahan'):isDistrict?'Kecamatan':name==='Palu'?'Kota':'Kabupaten';found.set(name,{name,type:kind,code:isVillage?props.code:isDistrict?props.kdcpum:props.KDPKAB});const pp=polys(f),path=document.createElementNS(ns,'path');path.setAttribute('d',pp.flatMap(poly=>poly.map(r=>'M'+r.map(p=>pxy(p).map(v=>v.toFixed(2)).join(',')).join('L')+'Z')).join(' '));path.setAttribute('fill-rule','evenodd');path.dataset.name=name;path.dataset.regionType=isVillage?(props.kind==='kelurahan'?'kelurahan':props.kind==='desa'?'desa':'desa-kelurahan'):isDistrict?'kecamatan':name==='Palu'?'kota':'kabupaten';path.setAttribute('tabindex','0');path.setAttribute('aria-label',name);path.setAttribute('role','button');path.setAttribute('aria-pressed','false');const t=document.createElementNS(ns,'title');t.textContent=name;path.append(t);path.addEventListener('click',()=>select(name,true));path.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(name,true)}});svg.append(path);
{const ring=pp.map(p=>p[0]).sort((a,b)=>b.length-a.length)[0],p=ring.map(pxy);let lx=Infinity,ly=Infinity,hx=-Infinity,hy=-Infinity;for(const a of p){lx=Math.min(lx,a[0]);hx=Math.max(hx,a[0]);ly=Math.min(ly,a[1]);hy=Math.max(hy,a[1])}if((!isDistrict&&!isVillage)||Math.min(hx-lx,hy-ly)>17)labels.push({name,x:(lx+hx)/2,y:(ly+hy)/2});}}
if(!found.size)throw Error('Nama wilayah tidak cocok');for(const l of labels){const label=document.createElementNS(ns,'text');label.setAttribute('x',l.x);label.setAttribute('y',l.y);label.setAttribute('text-anchor','middle');label.setAttribute('class','map-label');label.textContent=l.name;svg.append(label)}rows=isDistrict||isVillage?[...found.values()].sort((a,b)=>a.name.localeCompare(b.name,'id')):names.map(n=>found.get(n)||{name:n,type:n==='Palu'?'Kota':'Kabupaten'});$('list-subtitle').textContent=isVillage?found.size+' desa/kelurahan termuat':isDistrict?found.size+' kecamatan termuat':'13 wilayah';$('map-status').textContent=isVillage?found.size+' desa/kelurahan termuat':isDistrict?found.size+' kecamatan termuat':found.size+'/13 wilayah termuat';msg.hidden=true;if(selected&&found.has(selected))select(selected);else renderList();resetView();document.dispatchEvent(new Event('territory-map-ready'));}
// Local regional geometry bundles are loaded once, then reused for all district drill-downs.
const regionCodes={'Banggai':'72.01','Poso':'72.02','Donggala':'72.03','Tolitoli':'72.04','Buol':'72.05','Morowali':'72.06','Banggai Kepulauan':'72.07','Parigi Moutong':'72.08','Tojo Una-Una':'72.09','Sigi':'72.10','Banggai Laut':'72.11','Morowali Utara':'72.12','Palu':'72.71'};
const regionBundles=new Map();
function validGeo(j){if(!Array.isArray(j?.features)||!j.features.length)throw Error('Data tidak valid');return j}
async function readGeoFile(path,timeout=8000){const r=await fetch(path,{signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
async function regionalGeometry(code){
  if(!regionBundles.has(code)){
    const task=(async()=>{
      const body=await readGeoFile('/data/geo/atlas/region-'+code+'.json');
      if(body.encoding!=='gzip-base64'||typeof body.data!=='string')throw Error('Format paket tidak valid');
      const bytes=Uint8Array.from(atob(body.data),c=>c.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const result=JSON.parse(await new Response(stream).text());
      validGeo(result.districts);
      return result;
    })();
    regionBundles.set(code,task);
    task.catch(()=>{if(regionBundles.get(code)===task)regionBundles.delete(code)});
  }
  return regionBundles.get(code);
}
async function fetchData(url){
  const u=new URL(url,'https://atlas.local'),region=u.searchParams.get('region'),district=u.searchParams.get('code');
  const staticPath=u.pathname==='/api/boundaries'?'/data/geo/sulteng-kabkota.json':region==='Palu'?'/data/geo/palu-kecamatan.json':/^72\.71\.0[1-8]$/.test(district||'')?'/data/geo/villages-'+district+'.json':null;
  if(staticPath){try{return validGeo(await readGeoFile(staticPath))}catch(e){console.warn('Salinan awal tidak tersedia',e.message)}}
  const code=regionCodes[region]||(/^72\.\d{2}\.\d{2}$/.test(district||'')?district.slice(0,5):null);
  if(code){try{const bundle=await regionalGeometry(code);return validGeo(district?bundle.villages[district]:bundle.districts)}catch(e){console.warn('Paket geometri tidak tersedia',e.message)}}
  return validGeo(await readGeoFile(url,18000));
}
const mapViews=new Map();function viewKey(){return activeDistrict?'village:'+activeDistrictCode:activeRegion?'district:'+activeRegion:'province'}function saveMapView(){mapViews.set(viewKey(),{zoom,pan:[...pan],selected})}function restoreMapView(){const v=mapViews.get(viewKey());if(v){zoom=v.zoom;pan=v.pan.slice();viewport();if(v.selected&&rows.some(r=>r.name===v.selected))select(v.selected)}}
async function openDistrict(name){saveMapView();const token=++request;activeRegion=name;activeDistrict='';activeDistrictCode='';villageData=null;selected='';districtData=null;rows=[];$('search').value='';$('search').placeholder='Cari kecamatan…';$('crumb').textContent='Sulawesi Tengah / '+name;$('map-title').textContent=format(name);$('map-subtitle').textContent='Batas kecamatan · referensi administratif';$('list-title').textContent='Kecamatan';$('list-subtitle').textContent='Memuat data…';$('back').hidden=false;$('map-status').textContent='Memuat kecamatan';svg.replaceChildren();renderList();resetDetail();document.dispatchEvent(new Event('territory-map-ready'));msg.hidden=false;msg.textContent='Memuat batas kecamatan…';try{const j=cache.get(name)||await fetchData('/api/districts?region='+encodeURIComponent(name));if(token!==request)return;cache.set(name,j);districtData=j;$('map-subtitle').textContent='Batas kecamatan · '+(j.edition||'Referensi administratif');renderMap(j.features,true);restoreMapView()}catch(e){if(token!==request)return;msg.textContent='Data kecamatan belum dapat dimuat. Kembali ke peta provinsi atau coba lagi.';$('list-subtitle').textContent='Data belum tersedia';$('map-status').textContent='Geometri belum tersedia';const b=el('button','Coba lagi','primary');b.onclick=()=>openDistrict(name);detail.append(b)}}
async function openVillage(name,code){if(!activeRegion||!/^72\.\d{2}\.\d{2}$/.test(code))return;saveMapView();const token=++request;activeDistrict=name;activeDistrictCode=code;selected='';villageData=null;rows=[];$('search').value='';$('search').placeholder='Cari desa/kelurahan…';$('crumb').textContent='Sulawesi Tengah / '+activeRegion+' / '+name;$('map-title').textContent='Kecamatan '+name;$('map-subtitle').textContent='Batas desa/kelurahan · BIG';$('list-title').textContent='Desa / kelurahan';$('list-subtitle').textContent='Memuat data…';$('back').hidden=false;$('map-status').textContent='Memuat desa/kelurahan';svg.replaceChildren();renderList();resetDetail();document.dispatchEvent(new Event('territory-map-ready'));msg.hidden=false;msg.textContent='Memuat batas desa/kelurahan…';try{const key='village:'+code,j=cache.get(key)||await fetchData('/api/villages?code='+encodeURIComponent(code));if(token!==request)return;cache.set(key,j);villageData=j;$('map-subtitle').textContent=j.edition||'Referensi administratif';renderMap(j.features,false,true);restoreMapView()}catch(e){if(token!==request)return;msg.textContent='Geometri desa/kelurahan belum tersedia. Kembali atau coba lagi.';$('list-subtitle').textContent='Data belum tersedia';$('map-status').textContent='Geometri belum tersedia';const b=el('button','Coba lagi','primary');b.onclick=()=>openVillage(name,code);detail.append(b)}}
function back(){if(activeDistrict){const region=activeRegion;return openDistrict(region)}saveMapView();++request;activeRegion='';activeDistrict='';activeDistrictCode='';villageData=null;selected='';districtData=null;rows=names.map(name=>({name,type:name==='Palu'?'Kota':'Kabupaten'}));$('search').value='';$('search').placeholder='Cari wilayah…';$('crumb').textContent='Sulawesi Tengah';$('map-title').textContent='Peta administratif';$('map-subtitle').textContent='Klik wilayah untuk membuka profil administratif';$('list-title').textContent='Kabupaten & kota';$('list-subtitle').textContent='13 wilayah';$('back').hidden=true;$('map-status').textContent='Memuat wilayah';resetDetail();renderList();if(provinceData){renderMap(provinceData.features,false);restoreMapView()}else load()}
$('search').addEventListener('input',renderList);$('back').onclick=back;$('zoom-in').onclick=()=>{zoom=Math.min(5,zoom*1.3);viewport(true)};$('zoom-out').onclick=()=>{zoom=Math.max(1,zoom/1.3);viewport(true)};$('reset').onclick=()=>{selected='';resetDetail();renderList();svg.querySelectorAll('path').forEach(p=>p.classList.remove('selected'));resetView();document.dispatchEvent(new Event('territory-map-ready'))};
// Pointer gestures: drag on the map, pinch with two fingers, and retain deliberate taps.
const pointers=new Map();let gesture=null,suppressClick=false;
function point(e){return [e.clientX,e.clientY]}
function distance(a,b){return Math.hypot(b[0]-a[0],b[1]-a[1])}
function center(a,b){return [(a[0]+b[0])/2,(a[1]+b[1])/2]}
function toMapDelta(dx,dy){
 const r=svg.getBoundingClientRect(),box=svg.viewBox.baseVal;
 const scale=Math.min(r.width/box.width,r.height/box.height)||1;
 return [dx/scale,dy/scale];
}
svg.addEventListener('pointerdown',e=>{
 if(e.button!==0&&e.pointerType==='mouse')return;
 pointers.set(e.pointerId,point(e));const ps=[...pointers.values()];
 if(ps.length===1){gesture={start:ps[0],last:ps[0],moved:false};suppressClick=false;}
 else if(ps.length===2){gesture={distance:distance(...ps),center:center(...ps),moved:true};suppressClick=true;for(const id of pointers.keys())try{svg.setPointerCapture(id)}catch{}}
});
svg.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId)||!gesture)return;pointers.set(e.pointerId,point(e));const ps=[...pointers.values()];
 if(ps.length>=2){const mid=center(ps[0],ps[1]),dist=distance(ps[0],ps[1]);const ratio=gesture.distance?dist/gesture.distance:1;const old=gesture.center||mid;const delta=toMapDelta(mid[0]-old[0],mid[1]-old[1]);zoom=Math.max(1,Math.min(5,zoom*ratio));pan=[pan[0]-delta[0],pan[1]-delta[1]];viewport();gesture={distance:dist,center:mid,moved:true};suppressClick=true;}
 else if(ps.length===1){const p=ps[0],last=gesture.last||p;if(distance(p,gesture.start||last)>5&&zoom>1){gesture.moved=true;suppressClick=true;try{svg.setPointerCapture(e.pointerId)}catch{}}if(gesture.moved&&zoom>1){const d=toMapDelta(p[0]-last[0],p[1]-last[1]);pan=[pan[0]-d[0],pan[1]-d[1]];viewport()}gesture.last=p;}
});
function endPointer(e){pointers.delete(e.pointerId);if(pointers.size===1){const p=[...pointers.values()][0];gesture={start:p,last:p,moved:suppressClick}}else if(!pointers.size)gesture=null;}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(ev,endPointer);
svg.addEventListener('click',e=>{if(suppressClick){e.stopImmediatePropagation();e.preventDefault();suppressClick=false}},{capture:true});

async function load(){const token=++request;msg.hidden=false;msg.textContent='Memuat geometri dari BIG…';try{const j=await fetchData('/api/boundaries');if(token!==request)return;provinceData=j;renderMap(j.features,false)}catch(e){if(token!==request)return;msg.textContent='Geometri BIG belum dapat dimuat. Daftar wilayah tetap dapat digunakan.';$('map-status').textContent='Geometri belum tersedia'}}
renderList();load();