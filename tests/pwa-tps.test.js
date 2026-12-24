'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
test('PWA cache works offline without caching API, TPS choices and CSV export still work', {timeout:90000},async()=>{
 let online=true;
 const region='7271',district='Mantikulore',village='Layana Indah',tps='7271081001001';
 const api={
  datasets:[{region_code:region,region_name:'Kota Palu',source_filename:'Fixture',source_note:'Test only'}],
  locations:[{district,village,tps_count:1,candidate_votes_total:3}],
  stations:[{tps_code:tps,tps_number:1,candidate_votes_total:3,source_page:1}],
  results:[{votes:3,dpr2024_candidates:{party:'Partai uji',candidate_number:1,name:'Caleg uji'}}],
  station:[{tps_code:tps,tps_number:1,region_code:region,district,village}],catalog:[],geography_compact:[]
 };
 const server=http.createServer(async(req,res)=>{
   if(!online){res.statusCode=503;res.end('offline fixture');return}
   const u=new URL(req.url,'http://localhost');
   if(u.pathname==='/api/dpr2024'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(api[u.searchParams.get('mode')]||[]));return}
   const f=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));try{const b=await fs.readFile(f);res.setHeader('Content-Type',mime[path.extname(f)]||'text/plain');res.end(b)}catch{res.statusCode=404;res.end('not found')}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
   const context=await browser.newContext({acceptDownloads:true}),page=await context.newPage(),base='http://127.0.0.1:'+server.address().port;
   await page.goto(base+'/tps.html?region='+region+'&district='+district+'&village='+encodeURIComponent(village));
   await page.waitForFunction(()=>document.getElementById('station').options.length===2);
   await page.selectOption('#station',tps);await page.waitForFunction(()=>document.querySelector('#rows').textContent.includes('Caleg uji'));
   assert.match(await page.locator('#result-subtitle').textContent(),/3 suara pribadi/);
   const downloadPromise=page.waitForEvent('download');await page.locator('#csv').click();const download=await downloadPromise;assert.match(download.suggestedFilename(),/DPR2024/);
   await page.goto(base+'/');await page.locator('#global-search-open').click();await page.locator('#global-query').fill(tps);await page.waitForFunction(()=>document.querySelector('.global-result')?.textContent.includes('Layana Indah'));await page.locator('.global-result').first().click();await page.waitForFunction(()=>document.querySelector('#rows')?.textContent.includes('Caleg uji'));assert.equal(await page.locator('#station').inputValue(),tps);
   await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
   const stored=await page.evaluate(async()=>{const k=(await caches.keys()).find(k=>k.startsWith('fathurrazaq-atlas-'));return (await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)});
   assert.ok(stored.includes('/'));assert.ok(stored.includes('/manifest.webmanifest'));assert.ok(!stored.some(p=>p.startsWith('/api/')));
   online=false;await page.goto(base+'/');await page.waitForFunction(()=>document.querySelectorAll('#geo path[data-name]').length===13&&document.querySelector('#h-total').textContent==='753.945');
   const r=await page.evaluate(async()=>{const res=await fetch('/api/dpr2024?mode=locations');return res.status});assert.equal(r,503);
 }finally{await browser.close();await new Promise(r=>server.close(r))}
});
