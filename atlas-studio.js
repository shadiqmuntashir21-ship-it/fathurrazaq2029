'use strict';
(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let mapAnimation=null,detailAnimations=[];
 document.addEventListener('territory-map-ready',()=>{
  const map=document.getElementById('geo');
  if(!map||!map.children.length||reduced.matches)return;
  mapAnimation?.cancel();
  mapAnimation=map.animate([{opacity:.5,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],{duration:440,easing:'cubic-bezier(.16,1,.3,1)'});
 });
 document.addEventListener('territory-selection',()=>{
  detailAnimations.forEach(a=>a.cancel());detailAnimations=[];
  const detail=document.getElementById('detail');
  if(detail&&!reduced.matches)[...detail.children].slice(0,8).forEach((el,i)=>{
   detailAnimations.push(el.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:310,delay:Math.min(i,5)*30,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
  });
  if(matchMedia('(max-width:760px), (max-height:530px) and (max-width:1000px)').matches){
   const panel=document.getElementById('regions');
   if(panel&&getComputedStyle(panel).position!=='fixed'&&!matchMedia('(max-width:760px) and (orientation:portrait)').matches)requestAnimationFrame(()=>panel.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'nearest'}));
  }
 });
 const mobileNav=document.createElement('nav');mobileNav.className='app-bottom-nav';mobileNav.setAttribute('aria-label','Navigasi aplikasi');
 const items=[
  ['home','/','Beranda','M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z'],
  ['atlas','/#explorer','Peta','M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16'],
  ['analytics','/hasil-provinsi.html','Analitik','M4 20V4m0 16h16M8 16v-5m5 5V7m5 9V4'],
  ['tps','/tps.html','TPS','M5 3h14v18H5z M8 8h8m-8 4h8m-8 4h5'],
  ['data','/ringkasan.html','Validasi','M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6z M8.5 12l2.5 2.5 4.5-5']
 ];
 for(const [key,href,label,path] of items){const a=document.createElement('a');a.href=href;a.dataset.section=key;a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg><span>'+label+'</span>';mobileNav.append(a)}
 document.body.append(mobileNav);
 const locate=()=>{const path=location.pathname;const atlas=document.getElementById('explorer');let active=path==='/tps.html'?'tps':path==='/hasil-provinsi.html'?'analytics':path==='/ringkasan.html'||path==='/pemilu.html'?'data':'home';if(atlas&&atlas.getBoundingClientRect().top<150)active='atlas';
  mobileNav.querySelectorAll('a').forEach(a=>{const current=a.dataset.section===active;a.classList.toggle('is-current',current);if(current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 };
 // Active destination tracks navigation and scroll, including returning from the atlas.
 let ticking=false;const onScroll=()=>{if(!ticking){ticking=true;requestAnimationFrame(()=>{ticking=false;locate()})}};
 locate();window.addEventListener('hashchange',locate);window.addEventListener('scroll',onScroll,{passive:true});
 const hero=document.querySelector('.atlas-hero');
 if(hero&&!reduced.matches){
  const photo=hero.querySelector('.hero-photo img');
  if(photo)photo.addEventListener('error',()=>{photo.style.display='none'},{once:true});
 }
 const nav=document.querySelector('.studio-nav'),current=nav?.querySelector('[aria-current=page]');
 if(nav&&current&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=Math.max(0,current.offsetLeft-nav.offsetLeft-(nav.clientWidth-current.offsetWidth)/2);
 if(!reduced.matches&&'IntersectionObserver' in window){
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(!entry.isIntersecting)return;
   entry.target.animate([{opacity:.65,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,easing:'cubic-bezier(.16,1,.3,1)'});
   reveal.unobserve(entry.target);
  }),{threshold:.15});
  document.querySelectorAll('.atlas-section-heading,.coverage-strip,.overview-hero').forEach(el=>reveal.observe(el));
 }
})();


