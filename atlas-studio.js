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
   requestAnimationFrame(()=>panel?.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'nearest'}));
  }
 });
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

