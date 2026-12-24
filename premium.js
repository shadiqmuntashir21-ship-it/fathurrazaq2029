'use strict';
(()=> {
 const root=document.documentElement, body=document.body;
 const safeGet=k=>{try{return localStorage.getItem(k)}catch{return null}},safeSet=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
 function theme(mode){root.dataset.theme=mode;document.querySelectorAll('.theme-toggle').forEach(b=>{b.setAttribute('aria-pressed',String(mode==='dark'));b.title=mode==='dark'?'Tema terang':'Tema gelap'});document.querySelector('meta[name=theme-color]')?.setAttribute('content',mode==='dark'?'#111a26':'#101827')}
 theme(safeGet('atlas-theme')==='dark'?'dark':'light');
 document.querySelectorAll('.theme-toggle').forEach(b=>b.addEventListener('click',()=>{const mode=root.dataset.theme==='dark'?'light':'dark';theme(mode);safeSet('atlas-theme',mode)}));
 const collapse=document.getElementById('side-collapse');
 function compact(on){body.classList.toggle('sidebar-collapsed',on);collapse?.setAttribute('aria-pressed',String(on));if(collapse)collapse.title=on?'Perluas sidebar':'Perkecil sidebar'}
 compact(safeGet('atlas-sidebar')==='compact');
 collapse?.addEventListener('click',()=>{const on=!body.classList.contains('sidebar-collapsed');compact(on);safeSet('atlas-sidebar',on?'compact':'full')});
 const install=document.getElementById('install-app');
 let prompt;
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;if(install)install.hidden=false});
 install?.addEventListener('click',async()=>{if(!prompt)return;const p=prompt;prompt=null;install.hidden=true;await p.prompt()});
 window.addEventListener('appinstalled',()=>{if(install)install.hidden=true;prompt=null});
 if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(err=>console.warn('PWA tidak tersedia',err.message)),{once:true});
})();
