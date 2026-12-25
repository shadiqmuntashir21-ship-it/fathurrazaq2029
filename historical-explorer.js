'use strict';
(()=>{
 const M=MapAnalytics, $=id=>document.getElementById(id), picker=$('history-region'), status=$('history-source');
 if(!picker)return;
 const summaries=new Map(), names=new Map();
 const fmt=n=>Number(n).toLocaleString('id-ID'), pct=n=>Number(n).toLocaleString('id-ID',{maximumFractionDigits:1})+'%';
 const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
 async function get(path){const r=await fetch(path,{signal:AbortSignal.timeout(22000)});if(!r.ok)throw Error('Data tidak tersedia');return r.json()}
 function combined(){
  const values=[...summaries.values()];if(!values.length)return null;
  const merge=key=>{const m=new Map();for(const s of values)for(const r of s[key]){if(!m.has(r.id))m.set(r.id,{...r,votes:0});m.get(r.id).votes+=r.votes}return [...m.values()].sort((a,b)=>b.votes-a.votes||a.name.localeCompare(b.name,'id'))};
  return {total:values.reduce((n,s)=>n+s.total,0),tps:values.reduce((n,s)=>n+s.tps,0),parties:merge('parties'),candidates:merge('candidates')};
 }
 function ranks(target,records,total,candidate){
  target.replaceChildren();const list=node('div','','historical-rank-list');
  function draw(limit){list.replaceChildren();for(const [i,r] of records.slice(0,limit).entries()){
   const item=node('div','','historical-rank-row'),title=node('div','','historical-rank-title'),label=node('span',(i+1)+'. '+r.name+(candidate?' · '+r.party:'')),number=node('strong',fmt(r.votes));
   const track=node('div','','historical-track'),bar=node('i');bar.style.width=(total?100*r.votes/total:0)+'%';bar.style.background=M.partyColor(candidate?r.partyId:r.id);track.append(bar);title.append(label,number);item.append(title,track,node('small',total?pct(100*r.votes/total):'—'));list.append(item);
  }}
  draw(8);target.append(list);
  if(records.length>8){const b=node('button','Lihat semua ('+records.length+')','rank-toggle');b.type='button';b.setAttribute('aria-expanded','false');b.onclick=()=>{const open=b.getAttribute('aria-expanded')==='true';draw(open?8:records.length);b.setAttribute('aria-expanded',String(!open));b.textContent=open?'Lihat semua ('+records.length+')':'Tampilkan 8 teratas'};target.append(b)}
 }
 function render(){
  const prev=picker.value;picker.replaceChildren(new Option('Sulawesi Tengah',''),...[...names].sort((a,b)=>a[1].localeCompare(b[1],'id')).map(([k,n])=>new Option(n,k)));if(names.has(prev))picker.value=prev;
  const s=picker.value?summaries.get(picker.value):combined();
  const totals=$('history-totals');totals.replaceChildren();
  for(const [label,value] of [['Suara pribadi caleg',s?fmt(s.total):'—'],['TPS tercakup',s?fmt(s.tps):'—'],['Caleg',s?fmt(s.candidates.length):'—']]){const cell=node('div');cell.append(node('small',label),node('strong',value));totals.append(cell)}
  ranks($('history-parties'),s?.parties||[],s?.total||0,false);ranks($('history-candidates'),s?.candidates||[],s?.total||0,true);
  document.dispatchEvent(new CustomEvent('atlas-history-rendered',{detail:{scope:picker.value,summaries:[...summaries.entries()].map(([code,data])=>({code,name:names.get(code)||code,...data}))}}))
 }
 function index(ds,groups,catalog){const s=M.summarize(M.decodeGeography(groups,catalog));if(!s)throw Error('Data kosong');const k=String(ds.region_code);summaries.set(k,s);names.set(k,ds.region_name)}
 picker.onchange=render;
 (async()=>{
  let fallback=false,failed=0;
  try{const snap=await get('/data/history-snapshot-20261224.json');for(const ds of snap.datasets)index(ds,snap.groups[ds.region_code],snap.catalog);fallback=true;status.textContent='Salinan '+snap.date+' · menyelaraskan database…';render()}catch{}
  try{const [all,catalog]=await Promise.all([get('/api/dpr2024?mode=datasets'),get('/api/dpr2024?mode=catalog')]);const published=new Set(all.map(d=>String(d.region_code)));for(const k of summaries.keys())if(!published.has(k)){summaries.delete(k);names.delete(k)}
   let cursor=0;await Promise.all(Array.from({length:Math.min(3,all.length)},async()=>{while(cursor<all.length){const ds=all[cursor++];try{index(ds,await get('/api/dpr2024?'+new URLSearchParams({mode:'geography_compact',region:ds.region_code})),catalog)}catch{failed++}}}));
   status.textContent=failed?'Sebagian sinkronisasi gagal · hasil terakhir yang tersedia ('+summaries.size+'/'+all.length+' wilayah)':'Database historis · '+summaries.size+' wilayah tersedia';render();
  }catch{status.textContent=fallback?'Salinan historis · sinkronisasi database belum tersedia':'Data belum dapat dimuat';render()}
 })();
})();
