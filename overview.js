'use strict';
(()=>{
 const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString('id-ID'),node=(tag,t='',cls='')=>{const n=document.createElement(tag);n.textContent=t;if(cls)n.className=cls;return n};
 const regions={'7201':'Banggai','7202':'Poso','7203':'Donggala','7204':'Tolitoli','7205':'Buol','7206':'Morowali','7207':'Banggai Kepulauan','7208':'Parigi Moutong','7209':'Tojo Una-Una','7210':'Sigi','7211':'Banggai Laut','7212':'Morowali Utara','7271':'Kota Palu'};
 const request=async(path)=>{const r=await fetch(path,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Data belum tersedia');return r.json()};
 const coverage=$('overview-rows'),chart=$('province-bars');
 function drawCoverage(items,candidates,source,metadata=new Map()){
  coverage.replaceChildren();let tps=0,votes=0,count=0;
  for(const [code,name] of Object.entries(regions)){
   const data=items.get(code);if(data){count++;tps+=data.tps;votes+=data.votes;}
   const tr=node('tr'),status=node('td'),badge=node('span',data?'Tersedia':'Belum tersedia','coverage-badge'+(data?' available':''));
   status.append(badge);tr.append(node('td',name),node('td',data?fmt(data.tps):'—'),node('td',data?fmt(data.votes):'—'),status,node('td',[metadata.get(code)?.source_filename,metadata.get(code)?.source_note].filter(Boolean).join(' · ')||'—'));coverage.append(tr);
  }
  $('overview-regions').textContent=count+' / 13';$('overview-tps').textContent=fmt(tps);$('overview-votes').textContent=fmt(votes);$('overview-candidates').textContent=fmt(candidates);$('overview-progress').style.width=100*count/13+'%';$('overview-status').textContent=source;
 }
 const fromGroups=groups=>({tps:groups.reduce((n,g)=>n+Number(g[2]),0),votes:groups.reduce((n,g)=>n+g[3].reduce((x,r)=>x+Number(r[1]),0),0)});
 if(coverage)(async()=>{
  let saved=false,items=new Map(),n=0,stamp='';
  try{const snap=await request('/data/history-snapshot-20261224.json');n=snap.catalog.length;stamp=snap.date;for(const ds of snap.datasets){items.set(ds.region_code,fromGroups(snap.groups[ds.region_code]))}saved=true;drawCoverage(items,n,'Salinan '+stamp+' · menyelaraskan database…',new Map(snap.datasets.map(d=>[d.region_code,d])))}catch(e){$('overview-status').textContent='Salinan data tidak tersedia.'}
  try{
   const [datasets,catalog]=await Promise.all([request('/api/dpr2024?mode=datasets'),request('/api/dpr2024?mode=catalog')]);const published=new Set(datasets.map(d=>d.region_code));for(const k of items.keys())if(!published.has(k))items.delete(k);
   const updates=await Promise.allSettled(datasets.map(async ds=>{const loc=await request('/api/dpr2024?'+new URLSearchParams({mode:'locations',region:ds.region_code}));return [ds.region_code,{tps:loc.reduce((v,r)=>v+Number(r.tps_count),0),votes:loc.reduce((v,r)=>v+Number(r.candidate_votes_total),0)}]}));
   let failed=0;for(const u of updates){if(u.status==='fulfilled')items.set(...u.value);else failed++}
   drawCoverage(items,catalog.length,failed?'Data tersedia · sebagian sinkronisasi gagal':'Terhubung database historis · '+datasets.length+' wilayah dipublikasikan',new Map(datasets.map(d=>[d.region_code,d])));
  }catch(e){$('overview-status').textContent=saved?'Salinan terakhir '+stamp+' · sinkronisasi belum tersedia':'Data belum dapat dimuat.'}
 })();
 if(chart)(async()=>{try{
  const j=await request('/data/hasil-dpr-provinsi-2024.json'),max=Math.max(...j.parties.map(p=>p.votes));
  for(const p of j.parties.slice().sort((a,b)=>b.votes-a.votes)){const row=node('div','','province-bar'),track=node('div','','province-track'),bar=node('i');bar.style.width=100*p.votes/max+'%';const ids={'PKB':1,'Gerindra':2,'PDI Perjuangan':3,'Golkar':4,'NasDem':5,'Partai Buruh':6,'Gelora':7,'PKS':8,'PKN':9,'Hanura':10,'Garuda':11,'PAN':12,'PBB':13,'Demokrat':14,'PSI':15,'Perindo':16,'PPP':17,'Partai Ummat':24};if(typeof MapAnalytics!=='undefined')bar.style.background=MapAnalytics.partyColor(ids[p.party]);track.append(bar);row.append(node('span',p.party),track,node('span',fmt(p.votes)));chart.append(row)}
 }catch(e){chart.append(node('p','Grafik belum dapat dimuat. Tabel resmi tetap tersedia.'))}})();
})();

