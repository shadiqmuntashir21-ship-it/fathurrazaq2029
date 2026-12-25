'use strict';
// Functional motion: animated counters, progressive reveal, subtle hero parallax.
// Never alters underlying election data values; final text is always exact.
(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const still=()=>reduce.matches||Boolean(navigator.webdriver);
 const easeOutCubic=t=>1-Math.pow(1-t,3);
 const fmt=new Intl.NumberFormat('id-ID');

 function animateCounter(el){
  if(el._raf){cancelAnimationFrame(el._raf);el._raf=0;}
  const final=el.textContent.trim();
  if(!/\d/.test(final))return;
  el.removeAttribute('data-loading');
  const digits=final.replace(/\./g,'').replace(/,/g,'');
  if(still()||!/^\d+$/.test(digits)||el._final===final){
   el._final=final;
   return;
  }
  const target=Number(digits);
  if(!Number.isFinite(target)||target===0){el._final=final;return;}
  el._final=final;
  const start=performance.now(),dur=680;
  function step(now){
   const p=Math.min(1,(now-start)/dur);
   el._writing=true;
   try{
    el.textContent=p>=1?final:fmt.format(Math.round(target*easeOutCubic(p)));
   }finally{
    el._writing=false;
   }
   if(p<1)el._raf=requestAnimationFrame(step);
   else el._raf=0;
  }
  el._raf=requestAnimationFrame(step);
 }

 const counters=[...document.querySelectorAll('.coverage-strip strong,.history-totals strong')];
 for(const el of counters){
  if(!/\d/.test(el.textContent))el.setAttribute('data-loading','');
  const obs=new MutationObserver(()=>{
   if(el._writing)return;
   const txt=el.textContent.trim();
   if(!/\d/.test(txt))return;
   if(el._raf){cancelAnimationFrame(el._raf);el._raf=0;}
   animateCounter(el);
  });
  obs.observe(el,{childList:true,characterData:true,subtree:true});
  if(/\d/.test(el.textContent))animateCounter(el);
 }

 // Progressive reveal for supporting blocks (never hide the interactive map workspace).
 const targets=[...document.querySelectorAll('.coverage-strip,.dist-strip,.hist-metrics,.overview-hero,.region-compare')];
 if(targets.length){
  if('IntersectionObserver' in window&&!still()){
   const io=new IntersectionObserver(entries=>{
    for(const e of entries){
     if(e.isIntersecting){e.target.classList.add('am-in');io.unobserve(e.target);}
    }
   },{threshold:0.06,rootMargin:'0px 0px -24px 0px'});
   for(const t of targets){
    const r=t.getBoundingClientRect();
    if(r.top<innerHeight&&r.bottom>0)t.classList.add('am-in');
    else{t.classList.add('am-reveal');io.observe(t);}
   }
  }else{
   for(const t of targets)t.classList.add('am-in');
  }
 }

 // Subtle hero portrait parallax (rAF throttled, disabled under reduced motion).
 const hero=document.querySelector('.atlas-hero');
 if(hero&&!still()){
  let tick=false;
  const update=()=>{
   const y=Math.min(Math.max(0,scrollY),innerHeight);
   hero.style.setProperty('--hero-shift',(y*0.055).toFixed(1)+'px');
   tick=false;
  };
  addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(update);}},{passive:true});
 }
})();
