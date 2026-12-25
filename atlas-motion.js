'use strict';
// Functional motion: counters, reveal, subtle parallax. Never alters data values.
(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const ease=t=>1-Math.pow(1-t,3);
 const fmt=new Intl.NumberFormat('id-ID');
 // Animated counters on coverage numbers; final text is always the original string.
 function count(el){
  const final=el.textContent.trim(),digits=final.replace(/\./g,'').replace(/,/g,'');
  el.removeAttribute('data-loading');
  if(reduce.matches||!/^\d+$/.test(digits)||el._am===final)return;
  el._am=final;const target=Number(digits),t0=performance.now(),dur=900;
  (function step(now){
   const p=Math.min(1,(now-t0)/dur);
   el.textContent=p>=1?final:fmt.format(Math.round(target*ease(p)));
   if(p<1)requestAnimationFrame(step);
  })(t0);
 }
 const nums=[...document.querySelectorAll('.coverage-strip strong')];
 nums.forEach(el=>{
  if(!/\d/.test(el.textContent))el.setAttribute('data-loading','');
  new MutationObserver(()=>{
   if(el._busy)return;
   const txt=el.textContent.trim();
   if(!/\d/.test(txt))return;
   el._busy=true;queueMicrotask(()=>{count(el);setTimeout(()=>el._busy=false,1000)});
  }).observe(el,{childList:true,characterData:true,subtree:true});
 });
 // Scroll reveal
 const targets=document.querySelectorAll('.coverage-strip,.atlas-section-heading,.workspace');
 if('IntersectionObserver' in window&&!reduce.matches){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('am-in');io.unobserve(e.target)}}),{threshold:.08});
  targets.forEach(t=>{t.classList.add('am-reveal');io.observe(t)});
 }
 // Subtle hero parallax (rAF throttled)
 const hero=document.querySelector('.atlas-hero');
 if(hero&&!reduce.matches){
  let tick=false;
  addEventListener('scroll',()=>{if(tick)return;tick=true;requestAnimationFrame(()=>{
   const y=Math.min(scrollY,innerHeight);hero.style.setProperty('--hero-shift',(y*.06).toFixed(1)+'px');tick=false});},{passive:true});
 }
})();
