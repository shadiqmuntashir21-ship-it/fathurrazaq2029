'use strict';
// Optional browser integration test: run with Playwright and Chromium installed.
const {test}=require('node:test'), assert=require('node:assert/strict');
const {chromium}=require('playwright'), fs=require('node:fs/promises'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const catalog=[{candidate_id:1,party_number:1,party:'Partai A',candidate_number:1,name:'Caleg A'},{candidate_id:2,party_number:2,party:'Partai B',candidate_number:1,name:'Caleg B'}];
const records=['Palu Timur','Palu Barat'].flatMap((district,i)=>catalog.map((c,j)=>({...c,district,village:i?'Kamonji':'Lolu Selatan',tps_count:2,personal_votes:(i===j?70:30)})));
test('historical map, filters, drill-down and responsive layout',async()=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}}), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('http://atlas.test/**',async route=>{
      const u=new URL(route.request().url());
      if(u.pathname==='/api/dpr2024'){
        const mode=u.searchParams.get('mode'), body=mode==='datasets'?[{region_code:'7271',region_name:'Kota Palu',source_filename:'Fixture test only'}]:mode==='catalog'?catalog:require('../api/dpr2024.js').compactGeography(records);
        return route.fulfill({json:body});
      }
      const file=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));
      try{
        const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json'};
        return route.fulfill({body:await fs.readFile(file),contentType:types[path.extname(file)]||'text/plain'});
      }catch{return route.fulfill({status:404,body:'Not found'});}
    });
    await page.goto('http://atlas.test/');
    await page.waitForFunction(()=>document.querySelector('#h-regions').textContent==='1 / 13'&&document.querySelectorAll('#geo path[data-name]').length===13);
    assert.equal(await page.locator('#h-total').textContent(),'200');
    await page.locator('#geo path[data-name="Palu"]').dispatchEvent('click');
    await page.locator('.analysis-rank').first().waitFor();
    assert.match(await page.locator('#detail').textContent(),/200/);
    await page.selectOption('#history-metric','share');
    await page.selectOption('#history-candidate','1');
    assert.match(await page.locator('.analysis-current').textContent(),/50%/);
    await page.locator('#detail button.primary').click();
    await page.waitForFunction(()=>document.querySelectorAll('#geo path[data-name]').length===8);
    await page.locator('#geo path[data-name="Palu Timur"]').dispatchEvent('click');
    assert.match(await page.locator('.analysis-current').textContent(),/70%/);
    await page.getByLabel('Bandingkan dengan wilayah').selectOption('Palu Barat');
    assert.match(await page.locator('.compare-result').textContent(),/Palu Barat/);
    await page.locator('#detail button.primary').click();
    await page.locator('#geo path[data-name="Lolu Selatan"]').waitFor();
    await page.locator('#geo path[data-name="Lolu Selatan"]').dispatchEvent('click');
    assert.match(await page.locator('.h-detail-link').getAttribute('href'),/village=Lolu\+Selatan/);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile horizontal overflow');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
