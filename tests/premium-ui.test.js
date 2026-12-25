'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..'),snap=require('../data/history-snapshot-20261224.json');
const args=['--no-sandbox','--disable-dev-shm-usage'];
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
test('premium desktop and mobile UI, search, detail, presentation and historical totals', {timeout:120000},async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  await page.addInitScript(()=>{Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true})});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://atlas.test/**',async route=>{const u=new URL(route.request().url());if(u.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'offline check'}});const file=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));try{return route.fulfill({body:await fs.readFile(file),contentType:mime[path.extname(file)]||'text/plain'})}catch{return route.fulfill({status:404,body:'Not found'})}});
  await page.goto('http://atlas.test/');
  await page.waitForFunction(()=>document.querySelectorAll('#geo path[data-name]').length===13&&document.querySelector('#h-regions').textContent==='5 / 13');
  assert.equal(await page.locator('#h-tps').textContent(),'4.691');assert.equal(await page.locator('#h-total').textContent(),'753.945');
  assert.equal(await page.locator('.workspace-sidebar nav a').count(),7);assert.ok(await page.locator('.workspace-sidebar').isVisible());
  if(process.env.ATLAS_SCREENSHOTS)await page.screenshot({path:'/tmp/atlas-desktop.png',fullPage:true});
  await page.locator('#side-collapse').click();assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('workspace-collapsed')));await page.locator('#side-collapse').click();
  await page.locator('#global-search-open').click();await page.locator('#global-query').fill('Mantikulore');await page.waitForFunction(()=>document.querySelectorAll('.global-result').length>0);await page.locator('.global-result').filter({hasText:'Kecamatan · Palu'}).first().click();await page.waitForFunction(()=>document.querySelector('#detail h3')?.textContent.includes('Mantikulore'));
  assert.ok(await page.locator('#detail').isVisible());await page.locator('#detail .primary').click();await page.waitForFunction(()=>document.querySelectorAll('#geo path[data-name]').length===8);
  await page.locator('#geo path[data-name="Layana Indah"]').dispatchEvent('click');assert.match(await page.locator('#detail').textContent(),/2.022/);assert.match(await page.locator('.h-detail-link').getAttribute('href'),/village=Layana\+Indah/);
  await page.locator('#zoom-in').click();
  const beforePinch=await page.locator('#geo').getAttribute('viewBox');
  await page.evaluate(()=>{const svg=document.getElementById('geo'),ev=(type,id,x,y)=>svg.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,button:0,bubbles:true}));ev('pointerdown',21,100,150);ev('pointerdown',22,200,150);ev('pointermove',22,270,150);ev('pointerup',22,270,150);ev('pointerup',21,100,150)});
  assert.notEqual(await page.locator('#geo').getAttribute('viewBox'),beforePinch);
  const vb=await page.locator('#geo').getAttribute('viewBox');assert.notEqual(vb,'0 0 800 540');
  await page.locator('#presentation-toggle').click();assert.ok(!(await page.locator('.workspace-sidebar').isVisible()));await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.fullscreenElement);assert.ok(await page.locator('.workspace-sidebar').isVisible());
  if(process.env.ATLAS_SCREENSHOTS)await page.screenshot({path:'/tmp/atlas-detail.png',fullPage:true});
  // Test real phone viewport, sheet opening, search and filter affordance.
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.locator('.workspace-sidebar').isVisible());
  await page.locator('#sheet-toggle').click();
  const expanded=await page.locator('#regions').getAttribute('data-sheet');assert.equal(expanded,'open');
  assert.ok(await page.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(process.env.ATLAS_SCREENSHOTS)await page.screenshot({path:'/tmp/atlas-mobile-detail.png'});
  await page.locator('#sheet-toggle').click();await page.locator('#filter-toggle').click();assert.ok(await page.locator('#history-metric').isVisible());
  await page.selectOption('#history-metric','share');assert.equal(await page.locator('#history-party').isDisabled(),false);
  await page.locator('#filter-toggle').click();
  await page.locator('#global-search-open').click();await page.locator('#global-query').fill('Nilam Sari Lawira');await page.waitForFunction(()=>Array.from(document.querySelectorAll('.global-result')).some(b=>b.textContent.includes('Caleg DPR RI')));await page.locator('.global-result').filter({hasText:'Caleg DPR RI'}).first().click();assert.equal(await page.locator('#history-metric').inputValue(),'candidate_votes_total');assert.notEqual(await page.locator('#history-candidate').inputValue(),'');
  await page.locator('#filter-toggle').click();
  if(process.env.ATLAS_SCREENSHOTS)await page.screenshot({path:'/tmp/atlas-mobile.png'});
  for(const [width,height] of [[360,780],[430,932],[844,390],[768,1024],[1024,768],[1280,720],[1920,1080]]){
   await page.setViewportSize({width,height});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width+'x'+height);
  }
  await page.locator('.theme-toggle').first().click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');await page.locator('.theme-toggle').first().click();
  for(const [url,expected] of [['/ringkasan.html','Ringkasan Pemetaan Politik'],['/hasil-provinsi.html','Analitik Pemilu'],['/tps.html','Data TPS'],['/pemilu.html','Statistik Pemilu 2024']]){
   await page.goto('http://atlas.test'+url);await page.locator('h1').waitFor();assert.match(await page.locator('h1').textContent(),new RegExp(expected));assert.equal(await page.locator('.workspace-sidebar nav a').count(),7);
   if(url==='/ringkasan.html'){await page.getByText('Katalog belum tersedia.').waitFor();assert.ok(await page.locator('#ws-error').isVisible())}
   if(url==='/hasil-provinsi.html')await page.waitForFunction(()=>document.querySelectorAll('.province-bar').length===18);
   await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),url+' mobile overflow');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
