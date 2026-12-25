'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..');
// Synthetic data is used only in browser tests.
const catalog=[{candidate_id:1,party_number:1,party:'Partai A',candidate_number:1,name:'Calon A'},
  {candidate_id:2,party_number:2,party:'Partai B',candidate_number:1,name:'Calon B'}];
const groups=[['Palu Timur','Lolu Selatan',1,[[1,70],[2,30]]],['Palu Barat','Kamonji',1,[[1,20],[2,80]]]];
const stations=[{tps_code:'7271010001001',region_code:'7271',district:'Palu Timur',village:'Lolu Selatan',tps_number:1,personal_votes:100,candidate_winner:1,party_winner:1},
  {tps_code:'7271020001001',region_code:'7271',district:'Palu Barat',village:'Kamonji',tps_number:1,personal_votes:100,candidate_winner:2,party_winner:2}];
const scope={wins_available:true,stations,candidates:catalog.map(c=>({...c,votes:c.candidate_id===1?90:110,tps_wins:1}))};
test('summary, map drilldown, candidate focus, mobile and data table', {timeout:60000},async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://workspace.test/**',async route=>{
   const u=new URL(route.request().url());
   if(u.pathname==='/api/dashboard')return route.fulfill({json:scope});
   if(u.pathname==='/api/dpr2024'){
    const mode=u.searchParams.get('mode');
    return route.fulfill({json:mode==='datasets'?[{region_code:'7271',region_name:'Kota Palu'}]:mode==='catalog'?catalog:mode==='votes_batch'?u.searchParams.get('codes').split(',').flatMap(tps_code=>catalog.map(c=>({tps_code,candidate_id:c.candidate_id,votes:10}))):mode==='results'?catalog.map(c=>({votes:10,dpr2024_candidates:c})):groups});
   }
   try{return route.fulfill({body:await fs.readFile(path.join(root,u.pathname.slice(1))),contentType:{'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json'}[path.extname(u.pathname)]||'text/plain'})}
   catch{return route.fulfill({status:404,body:'Not found'})}
  });
  await page.goto('http://workspace.test/ringkasan.html');
  await page.locator('.ws-map path[role=button]').first().waitFor();
  assert.match(await page.locator('#ws-status').textContent(),/2 TPS/);
  assert.equal(await page.locator('.workspace-sidebar nav a').count(),7);
  await page.selectOption('#ws-candidate','1');
  assert.match(await page.locator('#ws-content').textContent(),/Calon A/);
  await page.selectOption('#ws-district','Palu Timur');
  await page.locator('.ws-map path[role=button]').first().waitFor();
  assert.match(await page.locator('#ws-status').textContent(),/1 TPS/);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto('http://workspace.test/fokus.html?region=7271&candidate=1');
  await page.getByRole('link',{name:/Kembali ke Dashboard Utama/}).waitFor();
  await page.waitForFunction(()=>document.querySelector('#ws-title').textContent==='Calon A');
  assert.equal(await page.locator('.workspace-sidebar').count(),0);
  await page.goto('http://workspace.test/data-tps.html');
  await page.getByRole('button',{name:'Suara caleg'}).first().click();
  await page.getByText(/Perolehan setiap kandidat/).first().waitFor();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Ekspor rincian kandidat'}).click();
  assert.equal((await download).suggestedFilename(),'rincian-kandidat-tps.csv');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
