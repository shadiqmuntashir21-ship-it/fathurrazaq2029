'use strict';
// Analytics enhancement: interactive party distribution cross-filter, regional comparison bars,
// and indicator guide — strictly derived from loaded historical-explorer data (zero fabrication).
(()=>{
 const parties=document.getElementById('history-parties');
 const candidates=document.getElementById('history-candidates');
 const picker=document.getElementById('history-region');
 if(!parties||!picker)return;
 const M=typeof MapAnalytics!=='undefined'?MapAnalytics:window.MapAnalytics;
 const host=parties.closest('.historical-explorer');
 const fmt=n=>Number(n).toLocaleString('id-ID');
 const pct=n=>Number(n).toFixed(1).replace('.',',')+'%';
 const el=(tag,text='',cls='')=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};

 let selectedParty='';

 // 1. Distribution strip with interactive party buttons
 const strip=el('section','','dist-strip');
 strip.setAttribute('aria-label','Distribusi suara partai');
 const stripHead=el('div','','dist-strip-head');
 const title=el('h3','Distribusi suara pribadi caleg per partai');
 const filterPill=el('button','','history-party-pill');
 filterPill.type='button';
 filterPill.hidden=true;
 stripHead.append(title,filterPill);
 const bar=el('div','','dist-bar');
 bar.setAttribute('role','group');
 bar.setAttribute('aria-label','Pilih partai untuk menyoroti dan menyaring caleg');
 const legend=el('ul','','dist-legend');
 strip.append(stripHead,bar,legend);

 // 2. Regional comparison chart
 const compare=el('section','','region-compare');
 compare.hidden=true;
 compare.setAttribute('aria-label','Perbandingan wilayah tersedia');
 const compareHead=el('div','','region-compare-head');
 const compareTitle=el('h3','Perbandingan wilayah tersedia');
 const compareNote=el('p','','region-compare-note');
 compareHead.append(compareTitle,compareNote);
 const compareList=el('div','','region-compare-list');
 compare.append(compareHead,compareList);

 // 3. Collapsible indicator guide
 const guide=el('details','','indicator-guide');
 guide.innerHTML=
  '<summary>Cara membaca indikator</summary><dl>'+
  '<dt>Suara pribadi caleg</dt><dd>Jumlah suara yang diperoleh masing-masing caleg. Tidak mencakup suara yang hanya dicoblos ke partai.</dd>'+
  '<dt>Akumulasi partai</dt><dd>Penjumlahan suara pribadi seluruh caleg dalam satu partai.</dd>'+
  '<dt>Persentase</dt><dd>Dihitung dari seluruh suara pribadi caleg pada cakupan wilayah yang dipilih, bukan dari total suara sah resmi.</dd>'+
  '<dt>Data nol vs belum tersedia</dt><dd>Nilai 0 berarti wilayah sudah dipublikasikan namun perolehan pada filter tersebut nol. Wilayah belum tersedia (termasuk Poso yang ditangguhkan menunggu validasi) belum dipublikasikan.</dd></dl>';

 const totals=document.getElementById('history-totals');
 (totals||parties).insertAdjacentElement('afterend',strip);
 strip.insertAdjacentElement('afterend',compare);
 host?.append(guide);

 function norm(s){return String(s||'').trim().toLowerCase();}

 function applyPartyFilter(){
  const active=norm(selectedParty);
  filterPill.hidden=!selectedParty;
  if(selectedParty)filterPill.textContent='Filter partai: '+selectedParty+' ×';

  for(const btn of strip.querySelectorAll('button[data-party]')){
   const match=norm(btn.dataset.party)===active;
   btn.setAttribute('aria-pressed',String(match));
   btn.classList.toggle('is-dimmed',Boolean(active&&!match));
  }
  for(const row of parties.querySelectorAll('.historical-rank-row')){
   const name=row.querySelector('.historical-rank-title span')?.textContent.replace(/^\d+\.\s*/,'')||'';
   const match=norm(name)===active;
   row.classList.toggle('is-dimmed',Boolean(active&&!match));
   row.classList.toggle('is-highlighted',Boolean(active&&match));
  }
  if(candidates){
   for(const row of candidates.querySelectorAll('.historical-rank-row')){
    const raw=row.querySelector('.historical-rank-title span')?.textContent||'';
    const partyName=raw.includes('·')?raw.split('·').pop().trim():'';
    const match=norm(partyName)===active;
    row.classList.toggle('is-dimmed',Boolean(active&&!match));
    row.classList.toggle('is-highlighted',Boolean(active&&match));
   }
  }
 }

 function toggleParty(name){
  selectedParty=norm(selectedParty)===norm(name)?'':name;
  applyPartyFilter();
 }
 filterPill.addEventListener('click',()=>{selectedParty='';applyPartyFilter();});

 function buildDistribution(){
  bar.replaceChildren();
  legend.replaceChildren();
  const rows=[...parties.querySelectorAll('.historical-rank-row')].slice(0,8);
  let used=0;
  const available=new Set();
  for(const r of rows){
   const name=r.querySelector('.historical-rank-title span')?.textContent.replace(/^\d+\.\s*/,'').trim()||'';
   const i=r.querySelector('.historical-track i');
   const w=parseFloat(i?.style.width)||0;
   if(!w||!name)continue;
   available.add(norm(name));
   used+=w;
   const color=i.style.background;
   const seg=el('button');
   seg.type='button';
   seg.dataset.party=name;
   seg.style.flex=w+' 0 0';
   seg.style.background=color;
   seg.title=name+' · '+pct(w)+' (klik untuk soroti)';
   seg.setAttribute('aria-label',name+' '+pct(w));
   seg.setAttribute('aria-pressed','false');
   seg.addEventListener('click',()=>toggleParty(name));
   bar.append(seg);

   const li=el('li');
   const chip=el('button');
   chip.type='button';
   chip.dataset.party=name;
   chip.setAttribute('aria-pressed','false');
   const dot=el('b');
   dot.style.background=color;
   chip.append(dot,document.createTextNode(name+' '+pct(w)));
   chip.addEventListener('click',()=>toggleParty(name));
   li.append(chip);
   legend.append(li);
  }
  if(used&&used<99.9){
   const rest=100-used;
   const seg=el('i','','dist-rest');
   seg.style.flex=rest+' 0 0';
   seg.title='Partai lain · '+pct(rest);
   bar.append(seg);
   const li=el('li'),wrap=el('span'),dot=el('b','','dist-rest');
   wrap.style.cssText='display:inline-flex;align-items:center;gap:6px;padding:3px 6px;font-size:12px;';
   wrap.append(dot,document.createTextNode('Lainnya '+pct(rest)));
   li.append(wrap);
   legend.append(li);
  }
  if(selectedParty&&!available.has(norm(selectedParty)))selectedParty='';
  strip.hidden=!bar.children.length;
  applyPartyFilter();
 }

 function buildRegionalComparison(detail){
  const list=(detail?.summaries||[]).slice().sort((a,b)=>(b.total||0)-(a.total||0));
  compareList.replaceChildren();
  if(list.length<2){compare.hidden=true;return;}
  const maxVotes=Math.max(1,...list.map(r=>r.total||0));
  const activeCode=String(detail.scope||'');
  compareNote.textContent=list.length+' / 13 kabupaten/kota tersedia · Poso ditangguhkan menunggu validasi';
  for(const r of list){
   const leader=r.parties?.[0];
   const color=leader&&M?M.partyColor(leader.id):'#2879D8';
   const btn=el('button','','region-compare-row'+(String(r.code)===activeCode?' is-active':''));
   btn.type='button';
   btn.setAttribute('aria-pressed',String(String(r.code)===activeCode));
   const meta=el('div','','region-compare-meta');
   meta.append(
    el('strong',r.name),
    el('small',(leader?leader.name:'—')+' · '+fmt(r.tps)+' TPS')
   );
   const track=el('div','','region-compare-track');
   const fill=el('i');
   fill.style.width=(100*(r.total||0)/maxVotes)+'%';
   fill.style.background=color;
   track.append(fill);
   const votes=el('div','','region-compare-votes');
   votes.append(document.createTextNode(fmt(r.total||0)),el('small','suara pribadi'));
   btn.append(meta,track,votes);
   btn.addEventListener('click',()=>{
    const target=String(r.code)===activeCode?'':String(r.code);
    picker.value=target;
    picker.dispatchEvent(new Event('change',{bubbles:true}));
   });
   compareList.append(btn);
  }
  compare.hidden=false;
 }

 document.addEventListener('atlas-history-rendered',e=>{
  buildDistribution();
  buildRegionalComparison(e.detail);
 });

 let t;
 const obs=new MutationObserver(()=>{clearTimeout(t);t=setTimeout(buildDistribution,30);});
 obs.observe(parties,{childList:true,subtree:true});
 if(candidates)new MutationObserver(()=>applyPartyFilter()).observe(candidates,{childList:true,subtree:true});
 buildDistribution();
})();
