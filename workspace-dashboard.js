'use strict';
(()=>{
  const $=id=>document.getElementById(id), page=document.body.dataset.page, M=MapAnalytics;
  const fmt=n=>Number(n).toLocaleString('id-ID'), pct=n=>Number(n).toLocaleString('id-ID',{maximumFractionDigits:1})+'%';
  const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
  const opt=(value,label)=>new Option(label,value);
  const region=$('ws-region'),district=$('ws-district'),village=$('ws-village'),party=$('ws-party'),candidate=$('ws-candidate');
  const status=$('ws-status'),content=$('ws-content'),metrics=$('ws-metrics');
  const initial=new URLSearchParams(location.search);
  let catalog=[],datasets=[],scope=null,records=[],version=0,geometryVersion=0,selectedFeature='',tableSort='votes',descending=true;
  let baseRegion=initial.get('region')||'7271',wantedDistrict=initial.get('district')||'',wantedVillage=initial.get('village')||'';
  let wantedParty=initial.get('party')||'',wantedCandidate=initial.get('candidate')||'';
  const cache=new Map(), geoCache=new Map(), bundleCache=new Map();
  const normal=M.normalize;
  async function json(url,timeout=60000){
    const r=await fetch(url,{signal:AbortSignal.timeout(timeout)});
    const body=await r.json();if(!r.ok)throw Error(body.error||'Data tidak dapat dimuat');return body;
  }
  function memo(map,key,fn){if(!map.has(key)){const p=fn();map.set(key,p);p.catch(()=>map.delete(key));}return map.get(key)}
  const get=(mode,params={})=>json('/api/dpr2024?'+new URLSearchParams({mode,...params}));
  const getScope=r=>memo(cache,r,()=>json('/api/dashboard?'+new URLSearchParams({region:r})));
  const getGeo=r=>memo(geoCache,r,async()=>M.decodeGeography(await get('geography_compact',{region:r}),catalog).map(x=>({...x,region_code:r})));
  const uniq=a=>[...new Set(a)].sort((a,b)=>String(a).localeCompare(String(b),'id'));
  const current=()=>({region:region.value,district:district.value,village:village.value,party:party.value,candidate:candidate.value});
  function setOptions(select,label,items,value=''){
    select.replaceChildren(opt('',label),...items.map(([id,name])=>opt(String(id),name)));
    select.value=items.some(([id])=>String(id)===String(value))?String(value):'';
    select.disabled=!items.length;
  }
  function catalogControls(){
    const parties=[...new Map(catalog.map(c=>[String(c.party_number),c.party])).entries()];
    setOptions(party,'Semua partai',parties,wantedParty);candidateOptions(wantedCandidate);
  }
  function candidateOptions(preferred=''){
    const list=catalog.filter(c=>!party.value||String(c.party_number)===party.value);
    setOptions(candidate,'Semua kandidat',list.map(c=>[c.candidate_id,c.name+' · '+c.party]),preferred);
  }
  function locationControls(d='',v=''){
    const stations=scope?.stations||[];
    const ds=region.value==='72'?[]:uniq(stations.map(s=>s.district));
    setOptions(district,'Semua kecamatan',ds.map(x=>[x,x]),d);
    const vs=district.value?uniq(stations.filter(s=>s.district===district.value).map(s=>s.village)):[];
    setOptions(village,'Semua desa/kelurahan',vs.map(x=>[x,x]),v);
  }
  function syncUrl(){
    const q=new URLSearchParams(location.search);const c=current();
    for(const [k,v] of Object.entries(c)){if(v)q.set(k,v);else q.delete(k)}
    history.replaceState(null,'',location.pathname+'?'+q);
  }
  function stationScope(){
    const c=current();return (scope?.stations||[]).filter(s=>
      (!c.district||s.district===c.district)&&(!c.village||s.village===c.village));
  }
  function recordScope(){
    const c=current();return records.filter(r=>
      (!c.district||r.district===c.district)&&(!c.village||r.village===c.village));
  }
  function summary(rs,ss){
    const s=M.summarize(rs);if(!s)return null;
    const wins=new Map(),pwins=new Map();
    for(const st of ss){
      if(st.candidate_winner!=null)wins.set(String(st.candidate_winner),(wins.get(String(st.candidate_winner))||0)+1);
      if(st.party_winner!=null)pwins.set(String(st.party_winner),(pwins.get(String(st.party_winner))||0)+1);
    }
    return {...s,tps:ss.length,candidates:s.candidates.map(c=>({...c,wins:scope?.wins_available===false?null:(wins.get(c.id)||0)})),
      parties:s.parties.map(p=>({...p,wins:scope?.wins_available===false?null:(pwins.get(p.id)||0)}))};
  }
  function filtered(s){
    if(!s)return null;
    const c=current();return {...s,candidates:s.candidates.filter(x=>
      (!c.party||x.partyId===c.party)&&(!c.candidate||x.id===c.candidate)),
      parties:s.parties.filter(x=>!c.party||x.id===c.party)};
  }
  function card(title){const n=el('section','','ws-card');n.append(el('h2',title));return n}
  function metric(label,value,note=''){
    const n=el('article','','ws-card ws-metric');n.append(el('span',label),el('strong',value));
    if(note)n.append(el('small',note));return n;
  }
  function demographic(ss){
    const sum=field=>ss.length&&ss.every(x=>x[field]!=null)?ss.reduce((n,x)=>n+Number(x[field]),0):null;
    const voters=sum('voters_total'),users=sum('users_total');
    return {voters,male:sum('voters_male'),female:sum('voters_female'),users,
      valid:sum('valid_votes'),invalid:sum('invalid_votes'),
      unused:voters!==null&&users!==null&&voters>=users?voters-users:null,
      turnout:voters>0&&users!==null&&users<=voters?100*users/voters:null};
  }
  const display=n=>n===null?'—':fmt(n);
  function drawMetrics(s,ss){
    const regions=new Set(ss.map(x=>x.region_code));
    const districts=new Set(ss.map(x=>x.region_code+'|'+x.district));
    const villages=new Set(ss.map(x=>x.region_code+'|'+x.district+'|'+x.village));
    const known=s&&ss.length,d=demographic(ss);
    metrics.replaceChildren(
      metric('Kabupaten/kota',known?fmt(regions.size):'—'),
      metric('Kecamatan',known?fmt(districts.size):'—'),
      metric('Desa/kelurahan',known?fmt(villages.size):'—'),
      metric('TPS',known?fmt(ss.length):'—'),
      metric('Kandidat',known?fmt(s.candidates.length):'—'),
      metric('Jumlah pemilih',display(d.voters),d.voters===null?'Data belum lengkap':''),
      metric('Suara sah',display(d.valid),d.valid===null?'Data belum lengkap':''),
      metric('Suara tidak sah',display(d.invalid),d.invalid===null?'Data belum lengkap':''),
      metric('Partisipasi',d.turnout===null?'—':pct(d.turnout),d.turnout===null?'Data belum lengkap':'')
    );
  }
  function rankList(title,rows,total,kind='candidate',limit=8){
    const section=card(title),list=el('div','','ws-rank');
    function draw(n){
      list.replaceChildren();
      for(const r of rows.slice(0,n)){
        const line=el('div','','ws-rank-row'),top=el('div','','ws-rank-top');
        const name=el(kind==='candidate'?'a':'span',r.name+(kind==='candidate'?' · '+r.party:''));
        if(kind==='candidate')name.href=focusUrl({candidate:r.id});
        if(kind==='candidate')name.className='ws-link';
        top.append(name,el('strong',fmt(r.votes)));
        const track=el('div','','ws-track'),bar=el('i');
        bar.style.width=(total?100*r.votes/total:0)+'%';
        bar.style.background=M.partyColor(kind==='candidate'?r.partyId:r.id);
        track.append(bar);line.append(top,track,el('small',(total?pct(100*r.votes/total):'0%')+' · '+(r.wins===null?'Kemenangan TPS belum tersedia':fmt(r.wins||0)+' TPS dimenangkan')));
        list.append(line);
      }
    }
    draw(limit);section.append(list);
    if(rows.length>limit){const more=el('button','Lihat semua');more.type='button';let open=false;
      more.onclick=()=>{open=!open;draw(open?rows.length:limit);more.textContent=open?'Tampilkan ringkas':'Lihat semua'};section.append(more)}
    return section;
  }
  function focusUrl(extra={}){
    const q=new URLSearchParams();for(const [k,v] of Object.entries({...current(),...extra}))if(v)q.set(k,v);
    return '/fokus.html?'+q;
  }
  function note(text){return el('p',text,'ws-note')}
  function zone(value,baseline){
    if(value===null||!Number.isFinite(value)||!baseline)return '#9aa9b8';
    return value>=baseline*1.2?'#2b9361':value>=baseline*.8?'#e0b43c':'#c95750';
  }
  function groupMetric(s){
    if(!s||!s.total)return null;
    const c=current();return 100*(c.party||c.candidate?M.filtered(s,c.party,c.candidate):(M.leader(s.candidates)?.entry.votes||0))/s.total;
  }
  async function geometry(r,d){
    if(r==='72')return {features:(await memo(bundleCache,'province',()=>json('/data/geo/sulteng-kabkota.json',10000))).features,prop:'WADMKK'};
    const code=r.slice(0,2)+'.'+r.slice(2);
    const b=await memo(bundleCache,code,async()=>{
      const obj=await json('/data/geo/atlas/region-'+code+'.json',12000);
      if(obj.encoding!=='gzip-base64')throw Error('Format geometri tidak tersedia');
      const bytes=Uint8Array.from(atob(obj.data),c=>c.charCodeAt(0));
      return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    });
    if(!d)return {features:b.districts.features,prop:'wadmkc'};
    const f=b.districts.features.find(x=>normal(x.properties.wadmkc)===normal(d));
    const villages=f&&b.villages[f.properties.kdcpum];
    if(!villages)throw Error('Batas kelurahan belum tersedia');
    return {features:villages.features,prop:'name'};
  }
  function drawMap(geo,host,scopeSummary){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 700 460');svg.setAttribute('role','group');svg.setAttribute('aria-label','Peta wilayah interaktif');
    const polygons=f=>f.geometry?.type==='Polygon'?[f.geometry.coordinates]:f.geometry?.type==='MultiPolygon'?f.geometry.coordinates:[];
    const all=geo.features.flatMap(f=>polygons(f).flat(2)).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));
    if(!all.length)throw Error('Geometri kosong');
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(const [x,y] of all){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
    const cos=Math.cos((y0+y1)/2*Math.PI/180),scale=Math.min(650/((x1-x0)*cos),410/(y1-y0));
    const dx=(700-(x1-x0)*scale*cos)/2,dy=(460-(y1-y0)*scale)/2;
    const point=([x,y])=>[(x-x0)*scale*cos+dx,(y1-y)*scale+dy];
    const c=current(),groups=new Map();
    for(const r of records){
      if(c.district&&normal(r.district)!==normal(c.district))continue;
      const name=c.region==='72'?datasets.find(d=>d.region_code===r.region_code)?.region_name:
        c.district?r.village:r.district;
      if(!name)continue;const k=normal(name);
      if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
    }
    const summaries=new Map([...groups].map(([k,rs])=>[k,M.summarize(rs)]));
    const parentRecords=records.filter(r=>!c.district||normal(r.district)===normal(c.district));
    const baseline=groupMetric(M.summarize(parentRecords));
    for(const f of geo.features){
      const name=f.properties?.[geo.prop];if(!name)continue;
      const s=summaries.get(normal(name)),v=groupMetric(s);
      const p=document.createElementNS(ns,'path');
      p.setAttribute('d',polygons(f).flatMap(poly=>poly.map(ring=>'M'+ring.map(x=>point(x).map(n=>n.toFixed(2)).join(',')).join('L')+'Z')).join(' '));
      p.setAttribute('fill-rule','evenodd');p.setAttribute('fill',zone(v,baseline));
      p.setAttribute('tabindex','0');p.setAttribute('role','button');
      p.setAttribute('aria-label',name+' · '+(v===null?'Data belum tersedia':pct(v)+' suara pribadi'));
      p.setAttribute('aria-pressed',String(normal(name)===normal(selectedFeature||c.village)));
      const title=document.createElementNS(ns,'title');title.textContent=p.getAttribute('aria-label');p.append(title);
      if(geo.features.length<=20){
        const points=polygons(f).flat(2);let ax=Infinity,bx=-Infinity,ay=Infinity,by=-Infinity;
        for(const [x,y] of points){ax=Math.min(ax,x);bx=Math.max(bx,x);ay=Math.min(ay,y);by=Math.max(by,y);}
        const [x,y]=point([(ax+bx)/2,(ay+by)/2]),label=document.createElementNS(ns,'text');
        label.setAttribute('x',x);label.setAttribute('y',y);label.setAttribute('text-anchor','middle');label.textContent=name;svg.append(p,label);
      }
      const choose=()=>{
        selectedFeature=name;
        if(c.region==='72'){
          const ds=datasets.find(d=>normal(d.region_name)===normal(name));if(ds){region.value=ds.region_code;changeRegion();}
        }else if(!c.district){district.value=name;locationControls(name);selectedFeature='';render();}
        else{village.value=name;selectedFeature=name;render();}
      };
      p.addEventListener('click',choose);p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});
      if(!p.parentNode)svg.append(p);
    }
    host.replaceChildren(svg);
  }
  async function mapCard(s){
    const section=card('Peta Politik'),map=el('div','','ws-map'),legend=el('div','','ws-legend');
    section.append(note('Pilih wilayah pada peta untuk menelusuri rinciannya.'),map);
    for(const [color,label] of [['#2b9361','Kuat'],['#e0b43c','Menengah'],['#c95750','Lemah'],['#9aa9b8','Belum tersedia']]){
      const item=el('span'),sw=el('i');sw.style.background=color;item.append(sw,document.createTextNode(label));legend.append(item);
    }
    section.append(legend,note('Zona membandingkan pangsa suara pilihan dengan pangsa pada lingkup peta. Tanpa pilihan, digunakan pangsa caleg teratas. Kuat ≥120%, menengah 80–<120%, lemah <80% dari acuan. Ini ukuran relatif suara pribadi.'));
    map.append(el('p','Memuat batas wilayah…','ws-status'));
    const token=++geometryVersion,c=current();
    try{const g=await geometry(c.region,c.district);if(token!==geometryVersion)return section;drawMap(g,map,s);}
    catch(e){map.replaceChildren(el('p',e.message,'ws-empty'))}
    return section;
  }
  function detailCard(s,ss){
    const box=card('Detail wilayah'),c=current();
    box.append(el('h3',c.village||c.district||datasets.find(d=>d.region_code===c.region)?.region_name||'Sulawesi Tengah'));
    if(!s){box.append(note('Data wilayah belum tersedia.'));return box}
    const leader=M.leader(s.candidates),p=M.leader(s.parties);
    box.append(note(fmt(ss.length)+' TPS · '+fmt(s.total)+' suara pribadi'));
    box.append(el('p',leader?(leader.tied?'Caleg teratas seri':leader.entry.name)+' · '+fmt(leader.entry.votes)+' suara':'Belum ada suara caleg'));
    box.append(el('p',p?(p.tied?'Partai teratas seri':p.entry.name)+' · '+fmt(p.entry.votes)+' suara pribadi caleg':'Belum ada suara partai'));
    const d=demographic(ss);box.append(note('Pemilih: '+display(d.voters)+' · Partisipasi: '+(d.turnout===null?'—':pct(d.turnout))));
    const link=el('a','Buka profil wilayah →','ws-button');link.href=focusUrl();box.append(link);return box;
  }
  function demographics(){
    const box=card('Profil pemilih dan demografi'),ss=stationScope(),d=demographic(ss);
    const fields=[['Pemilih laki-laki',d.male],['Pemilih perempuan',d.female],['Pengguna hak pilih',d.users],
      ['Tidak menggunakan hak pilih',d.unused],['Suara sah',d.valid],['Suara tidak sah',d.invalid]];
    const grid=el('div','','ws-metrics');for(const [label,n] of fields)grid.append(metric(label,display(n),n===null?'Data belum lengkap':''));
    box.append(grid,note('Partisipasi: '+(d.turnout===null?'belum tersedia':pct(d.turnout))));
    if(fields.every(([,n])=>n===null))box.append(el('p','Data demografi belum tersedia dalam dataset TPS.','ws-empty'));
    const c=current(),groups=new Map();
    for(const st of ss){const name=c.region==='72'?datasets.find(x=>x.region_code===st.region_code)?.region_name:c.district?st.village:st.district;
      if(!groups.has(name))groups.set(name,[]);groups.get(name).push(st);}
    const table=el('table'),head=el('thead'),tr=el('tr'),body=el('tbody');
    for(const h of ['Wilayah','Pemilih','Pengguna hak pilih','Partisipasi','Suara sah','Tidak sah'])tr.append(el('th',h));head.append(tr);
    for(const [name,items] of groups){const m=demographic(items),row=el('tr');
      for(const v of [name,display(m.voters),display(m.users),m.turnout===null?'—':pct(m.turnout),display(m.valid),display(m.invalid)])row.append(el('td',v));body.append(row);}
    table.append(head,body);const wrap=el('div','','ws-table-wrap');wrap.append(table);box.append(wrap);return box;
  }
  function rankings(s){
    if(!s)return el('p','Belum ada hasil untuk wilayah ini.','ws-empty');
    const f=filtered(s),grid=el('div','','ws-chart-grid');
    grid.append(rankList('Perolehan kandidat',f.candidates,s.total),rankList('Akumulasi suara caleg per partai',f.parties,s.total,'party'));
    return grid;
  }
  function candidateProfile(s,rs){
    const box=card('Profil kandidat'),c=current(),candidateInfo=catalog.find(x=>String(x.candidate_id)===c.candidate);
    if(!candidateInfo){box.append(note('Pilih kandidat pada filter untuk melihat profil dan wilayah dengan suara tertinggi.'));return box}
    const row=s?.candidates.find(x=>x.id===c.candidate);
    box.append(el('h3',candidateInfo.name),note(candidateInfo.party+' · Nomor urut '+candidateInfo.candidate_number));
    if(!row){box.append(note('Data suara belum tersedia.'));return box}
    const places=new Map();
    for(const r of rs.filter(r=>String(r.candidate_id)===c.candidate)){
      const label=[r.village,r.district,datasets.find(d=>d.region_code===r.region_code)?.region_name].filter(Boolean).join(', ');
      places.set(label,(places.get(label)||0)+Number(r.personal_votes));
    }
    const top=[...places].sort((a,b)=>b[1]-a[1])[0];
    box.append(el('p',fmt(row.votes)+' suara pribadi · '+(row.wins===null?'Kemenangan TPS belum tersedia':fmt(row.wins)+' TPS dengan kemenangan tunggal')));
    if(top)box.append(el('p','Desa/kelurahan dengan suara tertinggi: '+top[0]+' · '+fmt(top[1])));
    return box;
  }
  function downloadCsv(name,headers,rows){
    const escape=v=>{let t=String(v??'');if(/^[=+@\-\t\r]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
    const blob=new Blob(['\ufeff'+[headers,...rows].map(r=>r.map(escape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function stationTable(ss,mapPage=false){
    const box=card(mapPage?'Daftar lokasi TPS':'Tabel Data TPS');
    if(mapPage){
      const field=el('label','Warna titik','ws-field'),color=el('select');
      color.append(opt('candidate','Kandidat teratas'),opt('party','Partai teratas'));
      field.append(color);const map=el('div','','ws-map'),info=el('div','','ws-station-detail');box.append(field,map,info);
      const draw=()=>{map.replaceChildren();drawStationsMap(ss,map,info,color.value)};
      color.onchange=draw;draw();
    }
    const actions=el('div','','ws-table-actions'),field=el('label','Cari TPS','ws-field'),search=el('input');
    search.type='search';search.placeholder='Kode, kelurahan, kecamatan…';field.append(search);actions.append(field);
    const exportBtn=el('button','Ekspor CSV');exportBtn.type='button';actions.append(exportBtn);
    const exportVotes=el('button','Ekspor rincian kandidat');exportVotes.type='button';actions.append(exportVotes);box.append(actions);
    let exporting=false,cancelExport=false;
    const exportStatus=el('p','','ws-status');exportStatus.setAttribute('role','status');box.append(exportStatus);
    const wrap=el('div','','ws-table-wrap'),pager=el('div','','ws-table-actions');box.append(wrap,pager);
    let index=0,shown=[],sort='district',desc=false;
    const c=current(),byId=new Map(catalog.map(x=>[String(x.candidate_id),x])),byParty=new Map(catalog.map(x=>[String(x.party_number),x.party]));
    const byRegionName=code=>datasets.find(d=>d.region_code===code)?.region_name||code;
    const nameOf=s=>scope.wins_available===false?'Belum tersedia':byId.get(String(s.candidate_winner))?.name||'Seri / tanpa suara';
    const partyOf=s=>scope.wins_available===false?'Belum tersedia':byParty.get(String(s.party_winner))||'Seri / tanpa suara';
    const columns=[['region_code','Kabupaten/kota',s=>datasets.find(d=>d.region_code===s.region_code)?.region_name||s.region_code],
      ['district','Kecamatan',s=>s.district],['village','Desa/kelurahan',s=>s.village],['tps_number','TPS',s=>s.tps_number],
      ['voters_total','Pemilih',s=>s.voters_total??'—'],['users_total','Pengguna hak pilih',s=>s.users_total??'—'],
      ['valid_votes','Suara sah',s=>s.valid_votes??'—'],['invalid_votes','Suara tidak sah',s=>s.invalid_votes??'—'],
      ['personal_votes','Suara pribadi',s=>s.personal_votes],['candidate_winner','Caleg teratas',nameOf],['party_winner','Partai teratas',partyOf]];
    function matching(){
      const q=search.value.trim().toLocaleLowerCase('id');
      return ss.filter(s=>(!c.candidate||String(s.candidate_winner)===c.candidate)&&(!c.party||String(s.party_winner)===c.party)&&
        (!q||[s.tps_code,s.district,s.village,nameOf(s),partyOf(s),s.region_code].join(' ').toLocaleLowerCase('id').includes(q)));
    }
    function draw(){
      shown=matching();const col=columns.find(x=>x[0]===sort)||columns[1];
      shown.sort((a,b)=>{const x=col[2](a),y=col[2](b);return (typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'id',{numeric:true}))*(desc?-1:1)});
      const table=el('table'),head=el('thead'),tr=el('tr'),body=el('tbody');
      for(const [key,label] of columns){const th=el('th'),b=el('button',label+(sort===key?(desc?' ↓':' ↑'):''));b.onclick=()=>{desc=sort===key?!desc:false;sort=key;index=0;draw()};th.append(b);tr.append(th)}
      tr.append(el('th','Rincian'));head.append(tr);
      for(const s of shown.slice(index*50,index*50+50)){
        const row=el('tr');for(const [, ,get] of columns)row.append(el('td',get(s)));
        const td=el('td'),b=el('button','Suara caleg');b.onclick=()=>stationDetail(s,td,b);td.append(b);row.append(td);body.append(row);
      }
      table.append(head,body);wrap.replaceChildren(table);pager.replaceChildren();
      const prev=el('button','Sebelumnya'),next=el('button','Berikutnya');prev.disabled=index===0;next.disabled=(index+1)*50>=shown.length;
      prev.onclick=()=>{index--;draw()};next.onclick=()=>{index++;draw()};
      pager.append(prev,el('span',fmt(shown.length)+' TPS · halaman '+fmt(index+1)),next);
      if(!shown.length)wrap.append(el('p','Tidak ada TPS yang sesuai filter.','ws-empty'));
    }
    search.oninput=()=>{index=0;draw()};
    exportBtn.onclick=()=>downloadCsv('data-tps.csv',columns.map(x=>x[1]),shown.map(s=>columns.map(x=>x[2](s))));
    exportVotes.onclick=async()=>{
      if(exporting){cancelExport=true;return}
      const selected=[...shown];if(!selected.length)return;
      exporting=true;cancelExport=false;exportVotes.textContent='Batalkan ekspor';
      const chunks=[],byId=new Map(catalog.map(x=>[String(x.candidate_id),x]));
      const esc=v=>{let t=String(v??'');if(/^[=+@\-\t\r]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
      const header=['Kabupaten/kota','Kecamatan','Desa/kelurahan','TPS','Kandidat','Partai','Suara pribadi'];
      try{
        for(let i=0;i<selected.length;i+=50){
          if(cancelExport)throw Error('Ekspor dibatalkan.');
          const batch=selected.slice(i,i+50),lookup=new Map(batch.map(x=>[x.tps_code,x]));
          let offset=0;
          while(true){
            if(cancelExport)throw Error('Ekspor dibatalkan.');
            const rows=await get('votes_batch',{codes:batch.map(x=>x.tps_code).join(','),offset:String(offset)});
            const lines=[];
            for(const row of rows){
              const st=lookup.get(row.tps_code),candidate=byId.get(String(row.candidate_id));
              if(!st||!candidate)throw Error('Rincian TPS tidak konsisten.');
              lines.push([byRegionName(st.region_code),st.district,st.village,st.tps_number,candidate.name,candidate.party,row.votes].map(esc).join(','));
            }
            if(lines.length)chunks.push(lines.join('\r\n')+'\r\n');
            if(rows.length<1000)break;offset+=rows.length;
          }
          exportStatus.textContent='Menyiapkan rincian '+fmt(Math.min(i+50,selected.length))+' / '+fmt(selected.length)+' TPS…';
        }
        const url=URL.createObjectURL(new Blob(['\ufeff'+header.map(esc).join(',')+'\r\n',...chunks],{type:'text/csv;charset=utf-8'}));
        const a=el('a');a.href=url;a.download='rincian-kandidat-tps.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
        exportStatus.textContent='Ekspor selesai.';
      }catch(e){exportStatus.textContent=e.message}
      finally{exporting=false;exportVotes.textContent='Ekspor rincian kandidat'}
    };

    if(c.candidate||c.party)box.append(note('Filter kandidat dan partai pada tabel memilih pemenang tunggal TPS.'));
    draw();return box;
  }
  async function drawStationsMap(ss,host,info,colorMode='candidate'){
    const points=ss.filter(s=>Number.isFinite(s.latitude)&&Number.isFinite(s.longitude));
    if(!points.length){host.classList.add('ws-empty');host.append(el('p','Koordinat TPS belum tersedia. Daftar TPS tetap dapat ditelusuri.'));return}
    host.append(el('p','Memuat peta…','ws-status'));
    try{
      const c=current(),geo=await geometry(c.region,c.district),ns='http://www.w3.org/2000/svg';
      const polygons=f=>f.geometry?.type==='Polygon'?[f.geometry.coordinates]:f.geometry?.type==='MultiPolygon'?f.geometry.coordinates:[];
      const coords=geo.features.flatMap(f=>polygons(f).flat(2)).concat(points.map(p=>[p.longitude,p.latitude]));
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(const [x,y] of coords){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
      const cos=Math.cos((y0+y1)/2*Math.PI/180),scale=Math.min(650/Math.max(.00001,(x1-x0)*cos),410/Math.max(.00001,y1-y0));
      const dx=(700-(x1-x0)*scale*cos)/2,dy=(460-(y1-y0)*scale)/2;
      const pt=([x,y])=>[(x-x0)*scale*cos+dx,(y1-y)*scale+dy];
      const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 700 460');svg.setAttribute('aria-label','Peta titik TPS');
      for(const f of geo.features){const path=document.createElementNS(ns,'path');
        path.setAttribute('d',polygons(f).flatMap(poly=>poly.map(r=>'M'+r.map(x=>pt(x).join(',')).join('L')+'Z')).join(' '));
        path.setAttribute('fill','#d4e3eb');path.setAttribute('fill-rule','evenodd');svg.append(path);}
      const byId=new Map(catalog.map(x=>[String(x.candidate_id),x]));
      for(const s of points){const dot=document.createElementNS(ns,'circle'),[x,y]=pt([s.longitude,s.latitude]);
        const winner=byId.get(String(s.candidate_winner));
        const color=colorMode==='party'?(s.party_winner!=null?M.partyColor(s.party_winner):'#64748b'):
          winner?M.candidateShade(winner.party_number,winner.candidate_number):'#64748b';
        const match=(!c.candidate||String(s.candidate_winner)===c.candidate)&&(!c.party||String(s.party_winner)===c.party);
        dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('r','4');dot.setAttribute('fill',color);
        dot.setAttribute('stroke','white');dot.setAttribute('opacity',match?'1':'.2');dot.setAttribute('tabindex','0');dot.setAttribute('role','button');
        const label='TPS '+s.tps_number+' · '+s.village+' · '+(winner?.name||'Seri / tanpa suara');
        dot.setAttribute('aria-label',label);const title=document.createElementNS(ns,'title');title.textContent=label;dot.append(title);
        const choose=()=>{info.replaceChildren(el('h3',label));const inner=el('div');info.append(inner);stationDetail(s,inner,{})};
        dot.addEventListener('click',choose);dot.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});
        svg.append(dot);
      }
      host.replaceChildren(svg);if(points.length<ss.length)host.append(note(fmt(points.length)+' dari '+fmt(ss.length)+' TPS memiliki koordinat.'));
    }catch(e){host.replaceChildren(el('p',e.message,'ws-empty'))}
  }
  async function stationDetail(s,td,button){
    if(td.querySelector('.ws-station-detail')){td.querySelector('.ws-station-detail').remove();return}
    const box=el('div','Memuat suara…','ws-station-detail');td.replaceChildren(box);
    try{
      const rows=await get('results',{tps:s.tps_code});
      const list=rows.map(r=>({name:r.dpr2024_candidates?.name,party:r.dpr2024_candidates?.party,votes:Number(r.votes)})).sort((a,b)=>b.votes-a.votes);
      box.replaceChildren(el('p','Suara pribadi · '+s.tps_code));
      const details=el('details'),summary=el('summary','Perolehan setiap kandidat ('+fmt(list.length)+')'),table=el('table'),body=el('tbody');
      for(const r of list){const tr=el('tr');for(const v of [r.name,r.party,fmt(r.votes)])tr.append(el('td',v));body.append(tr)}
      table.append(body);details.append(summary,table);box.append(details);
      const exp=el('button','Ekspor suara TPS');exp.onclick=()=>downloadCsv('suara-'+s.tps_code+'.csv',['Kandidat','Partai','Suara pribadi'],list.map(r=>[r.name,r.party,r.votes]));box.append(exp);
    }catch(e){box.replaceChildren(el('p',e.message,'ws-empty'))}
  }
  function render(){
    if(!scope)return;
    ++geometryVersion;
    const c=current(),ss=stationScope(),rs=recordScope(),s=summary(rs,ss);
    syncUrl();drawMetrics(s,ss);content.replaceChildren();
    if(page==='ringkasan'||page==='fokus'){
      if(page==='fokus'){
        const info=catalog.find(x=>String(x.candidate_id)===c.candidate);
        $('ws-title').textContent=info?info.name:(c.village||c.district||datasets.find(d=>d.region_code===c.region)?.region_name||'Profil wilayah');
        $('ws-crumb').textContent='Profil';if(info)content.append(candidateProfile(s,rs));
      }
      const grid=el('div','','ws-grid'),map=card('Peta Politik'),host=el('div','','ws-map'),legend=el('div','','ws-legend');
      map.append(note('Pilih wilayah untuk menelusuri kecamatan dan desa/kelurahan.'),host);
      for(const [color,label] of [['#2b9361','Kuat'],['#e0b43c','Menengah'],['#c95750','Lemah'],['#9aa9b8','Belum tersedia']]){
        const item=el('span'),sw=el('i');sw.style.background=color;item.append(sw,document.createTextNode(label));legend.append(item);
      }
      map.append(legend,note('Zona memakai pangsa suara pilihan terhadap pangsa lingkup peta. Tanpa pilihan, digunakan pangsa caleg teratas. Kuat ≥120%, menengah 80–<120%, lemah <80% dari acuan. Abu-abu berarti data atau acuan belum tersedia.'));
      host.append(el('p','Memuat batas wilayah…','ws-status'));
      grid.append(map,detailCard(s,ss));content.append(grid,rankings(s));
      const token=geometryVersion;
      geometry(c.region,c.district).then(g=>{if(token===geometryVersion)drawMap(g,host,s)}).catch(e=>{if(token===geometryVersion)host.replaceChildren(el('p',e.message,'ws-empty'))});
    }else if(page==='data-tps'||page==='peta-tps'){
      content.append(stationTable(ss,page==='peta-tps'));
    }else{
      const tab=new URLSearchParams(location.search).get('tab')||'suara';
      const titles={demografi:'Profil Pemilih dan Demografi',suara:'Perolehan Suara',calon:'Daftar Calon'};
      $('ws-title').textContent=titles[tab]||titles.suara;$('ws-crumb').textContent=titles[tab]||titles.suara;
      if(tab==='demografi')content.append(demographics());
      else if(tab==='calon'){
        content.append(candidateProfile(s,rs));
        if(s)content.append(candidateTable(filtered(s).candidates,s.total,s.candidates,rs));
      }else {content.append(rankings(s),voteTable(rs,ss));}
    }
    status.textContent=fmt(ss.length)+' TPS dalam cakupan · suara pribadi caleg';
  }
  function voteTable(rs,ss){
    const box=card('Tabel perolehan suara'),actions=el('div','','ws-table-actions');
    const level=el('select'),search=el('input');search.type='search';search.placeholder='Cari kandidat atau wilayah';
    level.setAttribute('aria-label','Kelompok wilayah');search.setAttribute('aria-label','Cari perolehan suara');
    for(const [v,t] of [['scope','Lingkup terpilih'],['region','Per kabupaten/kota'],['district','Per kecamatan'],['village','Per desa/kelurahan']])level.append(opt(v,t));
    const exp=el('button','Ekspor CSV'),wrap=el('div','','ws-table-wrap'),pager=el('div','','ws-table-actions');
    actions.append(level,search,exp);box.append(actions,wrap,pager);
    let pageIndex=0,sort='votes',desc=true,visible=[];
    const c=current(),byRegion=new Map(datasets.map(d=>[d.region_code,d.region_name]));
    const columns=[['rank','Peringkat'],['name','Kandidat'],['party','Partai'],['region','Kabupaten/kota'],['district','Kecamatan'],['village','Desa/kelurahan'],['votes','Suara'],['share','Persentase'],['wins','TPS dimenangkan']];
    function draw(){
      const groups=new Map(),lv=level.value;
      function keyOf(r){return JSON.stringify([lv==='scope'?(c.region==='72'?'72':r.region_code):r.region_code,
        lv==='district'||lv==='village'?r.district:lv==='scope'?c.district:'',
        lv==='village'?r.village:lv==='scope'?c.village:'']);}
      for(const r of rs){const k=keyOf(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
      const wins=new Map();
      for(const st of ss){const k=keyOf(st);if(st.candidate_winner!=null){const id=k+'|'+st.candidate_winner;wins.set(id,(wins.get(id)||0)+1);}}
      let rows=[];
      for(const [key,items] of groups){
        const sum=M.summarize(items),[r,d,v]=JSON.parse(key);
        for(const x of sum.candidates){
          if(c.party&&x.partyId!==c.party||c.candidate&&x.id!==c.candidate)continue;
          rows.push({...x,rank:sum.candidates.filter(a=>a.votes>x.votes).length+1,
            region:byRegion.get(r)||'Sulawesi Tengah',district:d||'Semua',village:v||'Semua',
            share:sum.total?100*x.votes/sum.total:0,wins:scope?.wins_available===false?null:(wins.get(key+'|'+x.id)||0)});
        }
      }
      const q=search.value.trim().toLocaleLowerCase('id');
      visible=rows.filter(r=>!q||[r.name,r.party,r.region,r.district,r.village].join(' ').toLocaleLowerCase('id').includes(q));
      visible.sort((a,b)=>(typeof a[sort]==='number'?a[sort]-b[sort]:String(a[sort]).localeCompare(String(b[sort]),'id'))*(desc?-1:1));
      const table=el('table'),head=el('thead'),tr=el('tr'),body=el('tbody');
      for(const [key,label] of columns){const th=el('th'),b=el('button',label+(sort===key?(desc?' ↓':' ↑'):''));b.onclick=()=>{desc=sort===key?!desc:true;sort=key;pageIndex=0;draw()};th.append(b);tr.append(th);}
      head.append(tr);
      for(const r of visible.slice(pageIndex*50,pageIndex*50+50)){const row=el('tr');for(const [key] of columns)row.append(el('td',key==='share'?pct(r[key]):r[key]??'—'));body.append(row);}
      table.append(head,body);wrap.replaceChildren(table);pager.replaceChildren();
      const prev=el('button','Sebelumnya'),next=el('button','Berikutnya');prev.disabled=!pageIndex;next.disabled=(pageIndex+1)*50>=visible.length;
      prev.onclick=()=>{pageIndex--;draw()};next.onclick=()=>{pageIndex++;draw()};pager.append(prev,el('span',fmt(visible.length)+' baris · halaman '+fmt(pageIndex+1)),next);
      if(!visible.length)wrap.append(el('p','Tidak ada hasil yang sesuai.','ws-empty'));
    }
    level.onchange=search.oninput=()=>{pageIndex=0;draw()};
    exp.onclick=()=>downloadCsv('perolehan-suara.csv',columns.map(x=>x[1]),visible.map(r=>columns.map(([k])=>r[k])));
    draw();return box;
  }
  function candidateTable(rows,total,all,rs){
    const topPlaces=new Map();
    for(const r of rs){
      const id=String(r.candidate_id),place=[r.village,r.district,datasets.find(d=>d.region_code===r.region_code)?.region_name].filter(Boolean).join(', ');
      if(!topPlaces.has(id))topPlaces.set(id,new Map());
      const places=topPlaces.get(id);places.set(place,(places.get(place)||0)+Number(r.personal_votes));
    }
    const box=card('Daftar kandidat'),wrap=el('div','','ws-table-wrap'),table=el('table'),head=el('thead'),tr=el('tr'),body=el('tbody');
    for(const h of ['Peringkat','No. urut','Nama','Partai','Suara','Pangsa','Wilayah suara tertinggi','TPS dimenangkan'])tr.append(el('th',h));
    head.append(tr);
    for(const r of rows){const row=el('tr'),td=el('td'),a=el('a',r.name,'ws-link');a.href=focusUrl({candidate:r.id,party:r.partyId});td.append(a);
      row.append(el('td',fmt(all.filter(x=>x.votes>r.votes).length+1)),el('td',r.number),td,el('td',r.party),el('td',fmt(r.votes)),el('td',total?pct(100*r.votes/total):'—'),
        el('td',[...(topPlaces.get(r.id)||[])].sort((a,b)=>b[1]-a[1])[0]?.[0]||'—'),el('td',display(r.wins)));body.append(row)}
    table.append(head,body);wrap.append(table);box.append(wrap);return box;
  }
  async function changeRegion(){
    const token=++version;scope=null;records=[];content.replaceChildren();metrics.replaceChildren();
    $('ws-error').hidden=true;status.textContent='Memuat data wilayah…';selectedFeature='';
    setOptions(district,'Semua kecamatan',[]);setOptions(village,'Semua desa/kelurahan',[]);
    try{
      const r=region.value,ids=r==='72'?datasets.map(d=>d.region_code):[r];
      const result=await getScope(r);
      const chunks=new Array(ids.length);let cursor=0;
      await Promise.all(Array.from({length:Math.min(3,ids.length)},async()=>{
        while(cursor<ids.length){const i=cursor++;chunks[i]=await getGeo(ids[i]);}
      }));
      if(token!==version)return;
      scope=result;records=chunks.flat();locationControls(wantedDistrict,wantedVillage);wantedDistrict='';wantedVillage='';
      render();
    }catch(e){
      if(token!==version)return;
      status.textContent='Data belum dapat dimuat.';$('ws-error-text').textContent=e.message;$('ws-error').hidden=false;
      drawMetrics(null,[]);
    }
  }
  region.onchange=()=>{wantedDistrict='';wantedVillage='';changeRegion()};
  district.onchange=()=>{locationControls(district.value);selectedFeature='';render()};
  village.onchange=()=>{selectedFeature=village.value;render()};
  party.onchange=()=>{candidateOptions();render()};
  candidate.onchange=render;
  $('ws-retry').onclick=changeRegion;
  (async()=>{
    try{
      [datasets,catalog]=await Promise.all([get('datasets'),get('catalog')]);
      const regions=[['72','Seluruh Sulawesi Tengah'],...datasets.map(d=>[d.region_code,d.region_name]).sort((a,b)=>a[1].localeCompare(b[1],'id'))];
      setOptions(region,'Pilih wilayah',regions,baseRegion);
      if(!region.value)region.value='72';
      catalogControls();await changeRegion();
    }catch(e){status.textContent='Katalog belum tersedia.';$('ws-error-text').textContent=e.message;$('ws-error').hidden=false;$('ws-retry').onclick=()=>location.reload();drawMetrics(null,[])}
  })();
})();
