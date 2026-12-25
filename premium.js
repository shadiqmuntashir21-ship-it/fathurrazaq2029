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
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 function installState(){if(install)install.hidden=installed()}
 installState();
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;installState()});
 function showInstallHelp(){
  let dialog=document.getElementById('install-help');
  if(!dialog){
   dialog=document.createElement('dialog');dialog.id='install-help';dialog.className='install-help';dialog.setAttribute('aria-labelledby','install-help-title');
   dialog.innerHTML='<div class="install-heading"><img src="/icons/icon-192.png" width="52" height="52" alt=""><div><h2 id="install-help-title">Pasang Fathurrazaq</h2><p>Buka Atlas seperti aplikasi.</p></div></div><div class="install-steps"><p><strong>iPhone / iPad</strong><br>Buka di Safari, ketuk Bagikan, lalu Tambahkan ke Layar Utama.</p><p><strong>Android</strong><br>Buka di Chrome, pilih menu ⋮, lalu Instal aplikasi atau Tambahkan ke layar utama.</p><p><strong>Laptop / desktop</strong><br>Buka di Chrome atau Edge, pilih ikon instal di bilah alamat atau menu Aplikasi jika tersedia.</p></div><button type="button" class="install-close">Mengerti</button>';
   dialog.querySelector('button').addEventListener('click',()=>dialog.close());document.body.append(dialog);
  }
  if(!dialog.open)dialog.showModal();
 }
 install?.addEventListener('click',async()=>{if(!prompt){showInstallHelp();return}const p=prompt;prompt=null;try{await p.prompt();await p.userChoice}catch{showInstallHelp()}installState()});
 window.addEventListener('appinstalled',()=>{if(install)install.hidden=true;prompt=null});
 if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(err=>console.warn('PWA tidak tersedia',err.message)),{once:true});
})();

