'use strict';
(()=>{
 const panel=document.getElementById('regions'),handle=$('sheet-toggle'),caption=$('sheet-caption'),listTab=$('panel-list'),detailTab=$('panel-detail'),sheetClose=$('sheet-close'),filters=$('history-filters'),filterButton=$('filter-toggle'),present=$('presentation-toggle'),regionOpen=$('mobile-regions-open');
 const mobile=()=>matchMedia('(max-width:760px), (max-height:530px) and (max-width:1000px)').matches;
 function setSheet(open){panel.dataset.sheet=open?'open':'peek';handle.setAttribute('aria-expanded',String(open));regionOpen?.setAttribute('aria-expanded',String(open));}
 function showPanel(kind,{open=true}={}){
  panel.dataset.panel=kind;listTab.setAttribute('aria-pressed',String(kind==='list'));detailTab.setAttribute('aria-pressed',String(kind==='detail'));
  if(open&&mobile())setSheet(true);
  caption.textContent=selected?selected:'Jelajahi '+(activeDistrict?'desa/kelurahan':activeRegion?'kecamatan':'wilayah');
  $('sheet-content').scrollTop=0;
 }
 handle.addEventListener('click',()=>setSheet(panel.dataset.sheet!=='open'));
 sheetClose.addEventListener('click',()=>setSheet(false));
 regionOpen?.addEventListener('click',()=>{if(panel.dataset.sheet==='open')setSheet(false);else showPanel('list')});
 listTab.addEventListener('click',()=>showPanel('list'));
 detailTab.addEventListener('click',()=>showPanel('detail'));
 let down=null,swiped=false;
 handle.addEventListener('pointerdown',e=>{down=e.clientY;swiped=false});
 handle.addEventListener('pointerup',e=>{if(down!==null&&Math.abs(e.clientY-down)>28){setSheet(e.clientY<down);swiped=true}down=null});
 handle.addEventListener('pointercancel',()=>down=null);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mobile()&&panel.dataset.sheet==='open'){setSheet(false);e.preventDefault()}});
 handle.addEventListener('click',e=>{if(swiped){e.stopImmediatePropagation();swiped=false}},{capture:true});
 document.addEventListener('territory-selection',()=>showPanel('detail'));
 document.addEventListener('territory-map-ready',()=>{showPanel('list',{open:false});if(mobile())setSheet(false)});
 // The profile and list are two views of the same atlas panel.
 filterButton.addEventListener('click',()=>{const on=filters.classList.toggle('filters-open');filterButton.setAttribute('aria-expanded',String(on));});
 let nativePresentation=false;
 function presentation(on,requestNative=false){
  document.body.classList.toggle('presentation',on);
  // Refit the current geography when switching presentation layouts.
  resetView();
  present.setAttribute('aria-pressed',String(on));
  present.querySelector('span').textContent=on?'Keluar presentasi':'Presentasi';
  present.title=on?'Keluar presentasi (Esc)':'Mode presentasi';
  if(on&&mobile())setSheet(false);
  if(on&&requestNative&&document.documentElement.requestFullscreen&&!document.fullscreenElement){
   document.documentElement.requestFullscreen().then(()=>{nativePresentation=true}).catch(()=>{});
  }
  if(!on&&document.fullscreenElement&&nativePresentation){nativePresentation=false;document.exitFullscreen().catch(()=>{});}
  if(!on&&new URLSearchParams(location.search).has('present')){const u=new URL(location.href);u.searchParams.delete('present');history.replaceState(null,'',u)}
 }
 document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement&&nativePresentation){nativePresentation=false;presentation(false);}
 });
 present.addEventListener('click',()=>presentation(!document.body.classList.contains('presentation'),true));
 document.querySelectorAll('a[href="/?present=1"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();presentation(true,true)}));
 if(new URLSearchParams(location.search).get('present')==='1')presentation(true);
 // Global search uses locally indexed administrative names; no API needed.
 const dialog=$('global-search'),query=$('global-query'),results=$('global-results');let searchIndex=null,searchTask=null,searchVersion=0;
 async function index(){
  if(searchIndex)return searchIndex;
  if(!searchTask)searchTask=fetch('/data/atlas-search.json',{signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error('Pencarian belum tersedia');return r.json()}).then(j=>searchIndex=j).catch(e=>{searchTask=null;throw e});
  return searchTask;
 }
 function openSearch(){if(!dialog.open)dialog.showModal();query.focus();index().catch(()=>{})}
 $('global-search-open').addEventListener('click',openSearch);
 $('global-search-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch()}if(e.key==='Escape'&&!dialog.open&&document.body.classList.contains('presentation'))presentation(false)});
 const norm=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 async function choose(entry){
  dialog.close();
  if(entry[0]==='t'){const [,name,region,district,village,tps]=entry;location.href='/tps.html?'+new URLSearchParams({region,district,village,tps});return}
  if(entry[0]==='c'){
   if(!catalog.some(c=>String(c.candidate_id)===String(entry[2]))){results.textContent='Data caleg belum tersedia.';dialog.showModal();return}
   mapMode='history';metricControl.value='candidate_votes_total';partyControl.value='';updateCandidates();candidateControl.value=String(entry[2]);refresh();filters.classList.add('filters-open');filterButton.setAttribute('aria-expanded','true');return;
  }
  const [kind,name,region,district,code]=entry;
  if(kind==='r'){if(activeRegion||activeDistrict){if(activeDistrict)await back();if(activeRegion)await back()}select(region);return}
  await openDistrict(region);
  if(activeRegion!==region||!districtData)return;
  if(kind==='d'){const row=rows.find(r=>r.code===code)||rows.find(r=>norm(r.name)===norm(name));if(row)select(row.name);return}
  const d=rows.find(r=>r.code===code)||rows.find(r=>norm(r.name)===norm(district));
  if(!d)return;
  await openVillage(d.name,d.code);const row=rows.find(r=>norm(r.name)===norm(name));if(activeRegion===region&&activeDistrict===d.name&&row)select(row.name);
 }
 query.addEventListener('input',async()=>{
  const v=++searchVersion,q=norm(query.value);results.replaceChildren();
  if(q.length<2){results.append(el('p','Ketik minimal 2 huruf.'));return}
  results.append(el('p','Mencari…'));
  try{
   if(/^\d{13}$/.test(q)){
    const r=await fetch('/api/dpr2024?'+new URLSearchParams({mode:'station',tps:q}),{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Pencarian TPS memerlukan koneksi database.');const items=await r.json();if(v!==searchVersion)return;results.replaceChildren();
    for(const t of items){const e=['t','TPS '+String(t.tps_number).padStart(3,'0'),t.region_code,t.district,t.village,t.tps_code],b=el('button','','global-result');b.type='button';b.append(el('strong',e[1]+' · '+t.village),el('small',t.district+' · '+t.tps_code));b.onclick=()=>choose(e);results.append(b)}
    if(!items.length)results.append(el('p','Kode TPS tidak ditemukan pada data yang dipublikasikan.'));return;
   }
   const data=await index();if(v!==searchVersion)return;
   const entries=[...data.regions,...data.districts,...data.villages,...data.candidates];
   const matched=entries.map(e=>({e,n:norm(e[1]),all:norm(e.slice(1).join(' '))})).filter(x=>x.all.includes(q)).sort((a,b)=>Number(b.n.startsWith(q))-Number(a.n.startsWith(q))||Number(b.n===q)-Number(a.n===q)||a.n.length-b.n.length).slice(0,24);
   results.replaceChildren();
   for(const {e} of matched){const b=el('button','','global-result');b.type='button';b.append(el('strong',e[1]),el('small',e[0]==='c'?'Caleg DPR RI · '+e[3]:e[0]==='r'?'Kabupaten/kota · Sulawesi Tengah':e[0]==='d'?'Kecamatan · '+e[2]:'Desa/kelurahan · '+e[3]+' · '+e[2]));b.onclick=()=>choose(e).catch(()=>{dialog.showModal();results.textContent='Wilayah belum dapat dimuat. Coba lagi.'});results.append(b)}
   if(!matched.length)results.append(el('p','Tidak ada hasil yang sesuai.'));
  }catch(e){if(v===searchVersion)results.textContent=e.message||'Pencarian gagal dimuat.'}
 });
})();

