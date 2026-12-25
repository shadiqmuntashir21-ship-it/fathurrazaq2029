'use strict';
const M=MapAnalytics, metricControl=$('history-metric'), partyControl=$('history-party'), candidateControl=$('history-candidate'), historyTab=$('layer-history');
const fmt=n=>Number(n).toLocaleString('id-ID',{maximumFractionDigits:0}), pct=n=>Number(n).toLocaleString('id-ID',{maximumFractionDigits:1})+'%';
const neutral='#9ca8b8', zeroColor='#eef4fb', tie='#475569', scale=['#dbeafe','#93c5fd','#3b82f6','#1e40af'];
const datasets=new Map(), aggregates=new Map();
let strengthBase=null;
let catalog=[],loaded=false,failures=0,loading=false, snapshotTried=false, snapshotDate='', expectedRegions=0;
const key=(region,district='',village='')=>[region,district,village].map(M.normalize).join('|');
function indexDataset(ds,records){
  const groups=new Map();
  for(const r of records){
    for(const k of [key(ds.region_name),key(ds.region_name,r.district),key(ds.region_name,r.district,r.village)]){
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(r);
    }
  }
  const next=new Map([...groups].map(([k,rs])=>[k,M.summarize(rs)]));
  const prefix=M.normalize(ds.region_name)+'|';
  for(const k of aggregates.keys())if(k.startsWith(prefix))aggregates.delete(k);
  for(const [k,s] of next)aggregates.set(k,s);
  if(records.length)datasets.set(M.normalize(ds.region_name),ds);
}
function stats(name){
  return aggregates.get(activeDistrict?key(activeRegion,activeDistrict,name):activeRegion?key(activeRegion,name):key(name))||null;
}
function scopeDataset(){return datasets.get(M.normalize(activeRegion||selected));}
function mode(){return metricControl.value;}
function category(){return ['party_leader','candidate_leader'].includes(mode());}
function percent(){return ['strength','share','margin','party_margin','candidate_share','party_share'].includes(mode());}
function filterLabel(){
  const c=catalog.find(c=>String(c.candidate_id)===candidateControl.value);
  const p=catalog.find(c=>String(c.party_number)===partyControl.value);
  return c?.name||(p?'Caleg '+p.party:'Seluruh caleg');
}
function metricLabel(){
  return ({strength:'Zona relatif · '+filterLabel(),party_leader:'Partai dengan akumulasi suara caleg tertinggi',candidate_leader:'Caleg suara pribadi tertinggi',share:'Persentase suara · '+filterLabel(),party_margin:'Selisih dua partai teratas (% suara pribadi)',candidate_share:'Persentase caleg teratas',party_share:'Persentase partai teratas (akumulasi caleg)',margin:'Selisih dua caleg teratas (% suara pribadi)',tps_count:'Jumlah TPS',candidate_votes_total:'Suara pribadi · '+filterLabel()})[mode()];
}
function shareOf(s){
  if(!s?.total)return null;
  if(partyControl.value||candidateControl.value)return M.filtered(s,partyControl.value,candidateControl.value)/s.total;
  return (M.leader(s.candidates)?.entry.votes||0)/s.total;
}
function computeStrengthBase(){
  let total=0;const votes=new Map();
  for(const row of rows){const s=stats(row.name);if(!s)continue;total+=s.total;
    for(const c of s.candidates)votes.set(c.id,(votes.get(c.id)||0)+c.votes);
  }
  if(!total)return null;
  if(partyControl.value||candidateControl.value){
    const selected=rows.reduce((n,r)=>n+M.filtered(stats(r.name),partyControl.value,candidateControl.value),0);
    return selected/total;
  }
  return Math.max(0,...votes.values())/total;
}
function value(s){
  if(mode()==='strength'){const share=shareOf(s);return share===null||!strengthBase?null:100*share/strengthBase;}
  return M.metric(s,mode(),partyControl.value,candidateControl.value);
}
function label(v){
  if(v===null)return mode()==='share'&&!partyControl.value&&!candidateControl.value?'Pilih partai atau caleg':'Data belum tersedia';
  if(category())return v.tied?'Seri · '+fmt(v.entry.votes)+' suara':v.entry.name+' · '+fmt(v.entry.votes)+' suara';
  return mode()==='strength'?pct(v)+' dari acuan':percent()?pct(v):fmt(v)+(mode()==='tps_count'?' TPS':' suara');
}
function candidateColor(id){
  const c=catalog.find(c=>String(c.candidate_id)===String(id));
  return c?M.candidateShade(c.party_number,c.candidate_number):neutral;
}
function categoricalColor(v){return v===null?neutral:v.tied?tie:mode()==='party_leader'?M.partyColor(v.entry.id):candidateColor(v.entry.id);}
function scaleConfig(values){
  const hi=percent()?Math.min(100,Math.max(1,Math.ceil(Math.max(0,...values.filter(v=>typeof v==='number'))/10)*10)):Math.max(0,...values.filter(v=>typeof v==='number'));
  const bounds=Array.from({length:4},(_,i)=>percent()?hi*(i+1)/4:Math.ceil(hi*(i+1)/4));
  const candidate=catalog.find(c=>String(c.candidate_id)===candidateControl.value);
  const party=candidate?.party_number||Number(partyControl.value);
  const colors=party&&['candidate_votes_total','share'].includes(mode())
    ? [0.76,0.55,0.3,0].map(t=>M.tint(M.partyColor(party),t)) : scale;
  return {hi,bounds,colors};
}
function numericColor(v,b){
  if(v===null)return neutral;
  if(v===0)return zeroColor;
  const idx=b.bounds.findIndex(x=>v<=x);
  return b.colors[idx<0?3:idx];
}
function paint(){
  const active=mapMode==='history';
  historyTab.classList.toggle('active',active);
  historyTab.setAttribute('aria-pressed',String(active));
  metricControl.disabled=!active||!loaded;
  const filters=active&&loaded&&['strength','candidate_votes_total','share'].includes(mode());
  partyControl.disabled=candidateControl.disabled=!filters;
  if(mode()==='strength')strengthBase=computeStrengthBase();
  const visible=rows.map(r=>({name:r.name,value:value(stats(r.name))})), lookup=new Map(visible.map(r=>[r.name,r.value])), bins=scaleConfig(visible.map(r=>r.value));
  const keys=new Map();
  for(const p of svg.querySelectorAll('path[data-name]')){
    const v=lookup.get(p.dataset.name)??null;
    const color=mode()==='strength'?(v===null?neutral:v>=120?'#2b9361':v>=80?'#e0b43c':'#c95750'):category()?categoricalColor(v):numericColor(v,bins);
    p.style.fill=active?color:'';
    p.classList.toggle('history-path',active);
    p.classList.toggle('history-missing',active&&v===null);
    p.classList.toggle('history-zero',active&&v===0);
    p.setAttribute('aria-label',p.dataset.name+(active?' · '+label(v):''));
    const title=p.querySelector('title');
    if(title)title.textContent=p.dataset.name+(active?' · '+label(v):'');
    if(category()&&v!==null)keys.set(v.tied?'Seri':v.entry.name,color);
  }
  if(!active)return;
  frame.dataset.mode='history';
  const items=[];
  if(mode()==='strength'){
    items.push(legendItem('Kuat ≥120% acuan','#2b9361'),legendItem('Menengah 80–<120%','#e0b43c'),legendItem('Lemah <80%','#c95750'));
  }else if(category()){
    for(const [name,color] of keys)items.push(legendItem(name,color));
  }else if(visible.some(r=>r.value!==null)){
    let start=0;
    for(let i=0;i<4;i++){
      const end=bins.bounds[i];
      if(end<start||i>0&&end===bins.bounds[i-1])continue;
      const f=percent()?pct:fmt;
      items.push(legendItem(start===end?f(end):(percent()&&i>0?'>':'')+f(start)+' – '+f(end),bins.colors[i]));
      start=percent()?end:end+1;
    }
  }
  if(!category()&&visible.some(r=>r.value===0))items.push(legendItem('0 (data tersedia)',zeroColor));
  items.push(legendItem(mode()==='share'&&!partyControl.value&&!candidateControl.value?'Pilih partai atau caleg':'Data tidak tersedia',neutral));
  legend.replaceChildren(...items);
  $('map-status').textContent=loading?(datasets.size?'Data tersedia · menyelaraskan API ('+datasets.size+'/'+(expectedRegions||datasets.size)+')':'Memuat hasil historis…'):failures?(datasets.size?'Data terakhir tersedia'+(snapshotDate?' · '+snapshotDate:'')+' · pembaruan belum lengkap':'Data gagal dimuat · coba ulang'):metricLabel();
}
function decorateList(){
  if(mapMode!=='history')return;
  for(const button of list.querySelectorAll('.region-row')){
    const name=button.querySelector('span')?.textContent, small=button.querySelector('small');
    if(small)small.textContent=label(value(stats(name)));
  }
}
function rankChart(title,entries,total,kind){
  const section=el('section','','analysis-rank');
  section.append(el('h4',title));
  const limit=Math.min(entries.length,5);
  const items=el('div','','analysis-rank-items');
  function draw(count){
    items.replaceChildren();
    for(const r of entries.slice(0,count)){
      const row=el('div','','analysis-rank-item');
      const top=el('div','','analysis-rank-label');
      top.append(el('span',r.name+(kind==='candidate'?' · '+r.party:'')),el('strong',fmt(r.votes)));
      const track=el('div','','analysis-track'), bar=el('div','','analysis-bar');
      bar.style.width=(total?100*r.votes/total:0)+'%';
      bar.style.background=M.partyColor(kind==='candidate'?r.partyId:r.id);
      track.append(bar);
      row.append(top,track,el('small',total?pct(100*r.votes/total)+' dari suara pribadi':'Tidak ada suara pribadi'));
      items.append(row);
    }
  }
  draw(limit);section.append(items);
  if(entries.length>limit){
    const toggle=el('button','Lihat semua ('+entries.length+')','rank-toggle');
    toggle.type='button';toggle.setAttribute('aria-expanded','false');
    toggle.onclick=()=>{const open=toggle.getAttribute('aria-expanded')!=='true';draw(open?entries.length:limit);toggle.textContent=open?'Tampilkan 5 teratas':'Lihat semua ('+entries.length+')';toggle.setAttribute('aria-expanded',String(open));};
    section.append(toggle);
  }
  return section;
}
function detailPanel(){
  detail.querySelector('.historical-detail')?.remove();
  if(!selected||mapMode!=='history')return;
  const s=stats(selected), box=el('div','','historical-detail');
  if(!s){box.append(el('p',loading?'Memuat hasil historis…':'Data historis untuk wilayah ini belum tersedia.'));detail.append(box);return;}
  const hero=el('div','','h-detail-hero'), votes=el('div',''), stations=el('div','');
  votes.append(el('small','Total suara pribadi'),el('strong',fmt(s.total)));
  stations.append(el('small','Cakupan TPS'),el('strong',fmt(s.tps)));
  hero.append(votes,stations); box.append(hero);
  const current=el('div','','analysis-current');
  current.append(el('small',metricLabel()),el('strong',label(value(s))));
  box.append(current);
  if(mode()==='strength')box.append(el('p','Zona membandingkan pangsa suara pilihan dengan pangsa pada lingkup peta. Tanpa pilihan digunakan pangsa caleg teratas.','h-scope-note'));
  const winner=M.leader(s.candidates);
  if(winner){
    const leader=el('div','','h-top-candidate');
    leader.append(el('small',winner.tied?'Peringkat teratas seri':'Caleg suara pribadi tertinggi'),el('b',winner.entry.name),el('span',winner.entry.party+' · '+fmt(winner.entry.votes)+' suara'));
    if(winner.margin!==null)leader.append(el('span','Selisih peringkat 1 dan 2: '+fmt(winner.margin)+' suara ('+pct(s.total?100*winner.margin/s.total:0)+')','h-margin'));
    box.append(leader);
  }
  const partyWinner=M.leader(s.parties);
  if(partyWinner){
    const facts=el('div','','h-top-candidate');
    facts.append(el('small','Partai teratas · akumulasi caleg'),el('b',partyWinner.entry.name+(partyWinner.tied?' (seri)':'')),el('span',fmt(partyWinner.entry.votes)+' suara · '+pct(100*partyWinner.entry.votes/s.total)));
    if(partyWinner.margin!==null)facts.append(el('span','Selisih dua teratas: '+fmt(partyWinner.margin)+' suara','h-margin'));
    box.append(facts);
  }
  box.append(rankChart('Caleg · suara pribadi',s.candidates,s.total,'candidate'),rankChart('Partai · akumulasi caleg',s.parties,s.total,'party'));
  const peers=rows.filter(r=>r.name!==selected&&stats(r.name));
  if(peers.length){
    const compare=el('section','','analysis-rank'), heading=el('h4','Perbandingan wilayah historis');
    const picker=document.createElement('select');picker.setAttribute('aria-label','Bandingkan dengan wilayah');
    picker.append(new Option('Pilih wilayah pembanding',''),...peers.map(r=>new Option(r.name,r.name)));
    const result=el('div','','compare-result');
    picker.onchange=()=>{
      result.replaceChildren();
      const other=stats(picker.value);if(!other)return;
      for(const [name,summary] of [[selected,s],[picker.value,other]]){
        const row=el('div','','compare-row');
        row.append(el('b',name),el('span',fmt(summary.total)+' suara pribadi'),el('span',fmt(summary.tps)+' TPS'),el('small',metricLabel()+': '+label(value(summary))));
        result.append(row);
      }
    };
    compare.append(heading,picker,result);box.append(compare);
  }
  const ds=scopeDataset();
  if(ds){
    const params=new URLSearchParams({region:ds.region_code});
    if(activeRegion)params.set('district',activeDistrict||selected);
    if(activeDistrict)params.set('village',selected);
    const link=el('a','Telusuri data per TPS →','h-detail-link');link.href='/tps.html?'+params;box.append(link);
    if(ds.imported_at)box.append(el('p','Sinkronisasi data · '+new Date(ds.imported_at).toLocaleDateString('id-ID',{timeZone:'Asia/Makassar'}),'h-scope-note'));
    box.append(el('p','Sumber: '+ds.source_filename+(ds.source_note?' · '+ds.source_note:''),'h-scope-note'));
  }
  if(ds){
    const q=new URLSearchParams({region:ds.region_code});
    if(activeRegion)q.set('district',activeDistrict||selected);
    if(activeDistrict)q.set('village',selected);
    const focus=el('a','Buka profil wilayah →','ws-button');focus.href='/fokus.html?'+q;box.append(focus);
  }
  box.append(el('p','Akumulasi partai hanya suara pribadi caleg, bukan total resmi suara partai. Persentase bukan tingkat partisipasi pemilih.','h-scope-note'));
  detail.append(box);
}
function updateCandidates(){
  const prior=candidateControl.value;
  const available=catalog.filter(c=>!partyControl.value||String(c.party_number)===partyControl.value);
  candidateControl.replaceChildren(new Option('Semua caleg',''),...available.map(c=>new Option(c.name+' · '+c.party+' · No. '+c.candidate_number,String(c.candidate_id))));
  if(available.some(c=>String(c.candidate_id)===prior))candidateControl.value=prior;
}
function setupCatalog(){
  const prior=partyControl.value;
  const parties=new Map(catalog.map(c=>[String(c.party_number),c.party]));
  partyControl.replaceChildren(new Option('Semua partai',''),...[...parties.entries()].sort((a,b)=>Number(a[0])-Number(b[0])).map(([id,name])=>new Option(id+' · '+name,id)));
  if(parties.has(prior))partyControl.value=prior;
  updateCandidates();
}
function refresh(){renderList();updateMapStyle();}
const originalStyle=updateMapStyle;
updateMapStyle=function(){originalStyle();paint();decorateList();detailPanel();};
const originalList=renderList;
renderList=function(){originalList();decorateList();};
const originalSelect=select;
select=function(name,fromMap=false){originalSelect(name,fromMap);paint();detailPanel();};
historyTab.onclick=()=>{mapMode='history';refresh();};
labelToggle.onchange=()=>updateMapStyle();
metricControl.onchange=()=>{if(mode()==='share'&&!partyControl.value&&!candidateControl.value){$('history-filters').classList.add('filters-open');$('filter-toggle').setAttribute('aria-expanded','true');}refresh();};
partyControl.onchange=()=>{candidateControl.value='';updateCandidates();refresh();};
candidateControl.onchange=refresh;
svg.addEventListener('pointermove',e=>{
  if(mapMode!=='history'||tooltip.hidden)return;
  const path=e.target.closest?.('path[data-name]');
  if(path)tooltip.append(el('small',label(value(stats(path.dataset.name)))));
});
async function get(mode,params={}){
  const response=await fetch('/api/dpr2024?'+new URLSearchParams({mode,...params}),{signal:AbortSignal.timeout(22000)});
  const data=await response.json();
  if(!response.ok||!Array.isArray(data))throw Error('Data tidak tersedia');
  return data;
}
function updateCoverage(){
  let tps=0,total=0;
  for(const ds of datasets.values()){const s=aggregates.get(key(ds.region_name));if(s){tps+=s.tps;total+=s.total;}}
  $('h-regions').textContent=datasets.size?fmt(datasets.size)+' / 13':loading?'Memuat…':'—';
  $('h-tps').textContent=datasets.size?fmt(tps):'—';
  $('h-total').textContent=datasets.size?fmt(total):'—';
  loaded=datasets.size>0;
  refresh();
}
async function loadSnapshot(){
  if(snapshotTried)return;
  snapshotTried=true;
  try{
    const response=await fetch('/data/history-snapshot-20261224.json',{signal:AbortSignal.timeout(8000)});
    if(!response.ok)return;
    const snapshot=await response.json();
    if(!Array.isArray(snapshot.catalog)||!Array.isArray(snapshot.datasets)||typeof snapshot.groups!=='object')return;
    catalog=snapshot.catalog;setupCatalog();expectedRegions=snapshot.datasets.length;
    for(const ds of snapshot.datasets){
      const records=M.decodeGeography(snapshot.groups[ds.region_code],catalog);
      if(records.length)indexDataset(ds,records);
    }
    snapshotDate=snapshot.date;updateCoverage();
  }catch(error){console.warn('Historical snapshot unavailable',error.message);}
}
async function loadHistory(){
  if(loading)return;
  loading=true;failures=0;updateMapStyle();
  $('history-retry').hidden=true;
  try{
    await loadSnapshot();
    const [all,cat]=await Promise.all([get('datasets'),get('catalog')]);
    catalog=cat;setupCatalog();expectedRegions=all.length;
    // A successful catalog request is authoritative for publication status.
    const published=new Set(all.map(ds=>M.normalize(ds.region_name)));
    for(const [name] of datasets)if(!published.has(name)){
      datasets.delete(name);
      for(const k of aggregates.keys())if(k.startsWith(name+'|'))aggregates.delete(k);
    }
    updateCoverage();
    // Limit concurrent requests to avoid saturating the database.
    let cursor=0;
    await Promise.all(Array.from({length:Math.min(3,all.length)},async()=>{
      while(cursor<all.length){
        const ds=all[cursor++];
        try{const groups=await get('geography_compact',{region:ds.region_code});const records=M.decodeGeography(groups,catalog);if(!records.length){failures++;continue;}indexDataset(ds,records);updateCoverage();}
        catch{failures++;}
      }
    }));
  }catch(error){failures++;console.warn('Historical sync unavailable',error.message);}
  finally{loading=false;$('history-retry').hidden=!failures;updateCoverage();}
}
$('history-retry').onclick=loadHistory;
mapMode='history';updateMapStyle();loadHistory();

