'use strict';
(()=>{
  const links=[
    ['ringkasan.html','Ringkasan','◫'],['index.html#explorer','Peta Politik','◇'],
    ['peta-tps.html','Peta TPS','⌖'],['analisis.html?tab=demografi','Demografi','▥'],
    ['analisis.html?tab=suara','Perolehan Suara','▤'],['data-tps.html','Data TPS','▦'],
    ['analisis.html?tab=calon','Daftar Calon','♙']
  ];
  const path=location.pathname.split('/').pop()||'index.html';
  const tab=new URLSearchParams(location.search).get('tab');
  const active=path==='analisis.html'?'analisis.html?tab='+ (tab||'suara'):path==='tps.html'?'data-tps.html':path;
  if(path==='fokus.html')return;
  document.body.classList.add('workspace-integrated');
  const side=document.createElement('aside');side.className='workspace-sidebar';
  const brand=document.createElement('a');brand.className='workspace-brand';brand.href='/ringkasan.html';
  const mark=document.createElement('span');mark.textContent='F';
  const title=document.createElement('strong');title.textContent='Fathurrazaq';const sub=document.createElement('small');sub.textContent='ATLAS 2029';title.append(sub);brand.append(mark,title);
  const nav=document.createElement('nav');nav.setAttribute('aria-label','Navigasi dashboard');
  for(const [href,label,icon] of links){
    const a=document.createElement('a');a.href='/'+href;
    const i=document.createElement('span');i.textContent=icon;i.setAttribute('aria-hidden','true');a.append(i,document.createTextNode(label));
    if(href.split('#')[0]===active||active==='index.html'&&href.startsWith('index.html'))a.setAttribute('aria-current','page');
    nav.append(a);
  }
  const foot=document.createElement('div');foot.className='workspace-sidefoot';foot.textContent='Pemilu DPR RI 2024';
  const collapse=document.createElement('button');collapse.type='button';collapse.id='side-collapse';collapse.className='workspace-collapse';
  collapse.textContent='‹';collapse.setAttribute('aria-label','Perkecil sidebar');
  function compact(on){
    document.body.classList.toggle('workspace-collapsed',on);
    collapse.textContent=on?'›':'‹';collapse.setAttribute('aria-pressed',String(on));
    collapse.setAttribute('aria-label',on?'Perluas sidebar':'Perkecil sidebar');
  }
  let saved=false;try{saved=localStorage.getItem('workspace-compact')==='1'}catch{}
  compact(saved);collapse.onclick=()=>{const on=!document.body.classList.contains('workspace-collapsed');compact(on);try{localStorage.setItem('workspace-compact',on?'1':'0')}catch{}};
  side.append(brand,nav,foot,collapse);document.body.prepend(side);
})();
