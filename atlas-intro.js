'use strict';
(()=>{
 const root=document.documentElement, intro=document.getElementById('atlas-intro'), shell=document.querySelector('.shell');
 if(!intro||!shell)return;
 const enter=document.getElementById('intro-enter'),skip=document.getElementById('intro-skip'),reopen=document.getElementById('intro-reopen');
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let previous=null;
 intro.setAttribute('role','dialog');intro.setAttribute('aria-modal','true');
 function open(){previous=document.activeElement;root.classList.add('intro-enabled');shell.inert=true;requestAnimationFrame(()=>enter.focus({preventScroll:true}));}
 function close(){root.classList.remove('intro-enabled');shell.inert=false;try{sessionStorage.setItem('atlas-intro-seen','1')}catch{};if(previous&&shell.contains(previous))previous.focus({preventScroll:true});else document.querySelector('.brand')?.focus({preventScroll:true});}
 if(root.classList.contains('intro-enabled'))open();
 enter.addEventListener('click',close);skip.addEventListener('click',close);reopen?.addEventListener('click',open);
 document.addEventListener('keydown',e=>{
  if(!root.classList.contains('intro-enabled'))return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab'){const items=[skip,enter];let i=items.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();enter.focus()}else if(!e.shiftKey&&(i===items.length-1||i<0)){e.preventDefault();skip.focus()}}
 });
 let mapAnimation=null,detailAnimations=[];
 document.addEventListener('territory-map-ready',()=>{
  const map=document.getElementById('geo');if(!map||!map.children.length||reduced.matches)return;
  mapAnimation?.cancel();mapAnimation=map.animate([{opacity:.45,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],{duration:420,easing:'cubic-bezier(.16,1,.3,1)'});
 });
 document.addEventListener('territory-selection',()=>{
  detailAnimations.forEach(a=>a.cancel());detailAnimations=[];
  if(reduced.matches)return;
  const detail=document.getElementById('detail');if(!detail)return;
  [...detail.children].slice(0,8).forEach((el,i)=>detailAnimations.push(el.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,delay:Math.min(i,5)*30,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'})));
 });
})();
