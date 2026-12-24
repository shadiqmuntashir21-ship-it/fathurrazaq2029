'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..');
test('all 13 regions and 177 districts navigate offline, published areas retain historical colors', {timeout:180000},async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],geoCalls=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('http://atlas.test/**',async route=>{
   const u=new URL(route.request().url());
   if(u.pathname.startsWith('/api/')){if(u.pathname!='/api/dpr2024')geoCalls.push(u.pathname);return route.fulfill({status:503,json:{error:'offline test'}})}
   try{return route.fulfill({body:await fs.readFile(path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1))),contentType:{'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json'}[path.extname(u.pathname)]|| (u.pathname==='/'?'text/html':'text/plain')})}catch{return route.fulfill({status:404,body:'Not found'})}
 });
 await page.goto('http://atlas.test/');
 await page.waitForFunction(()=>document.querySelectorAll('#geo path[data-name]').length===13&&document.querySelector('#h-regions').textContent==='5 / 13');
 const published=new Set(['Donggala','Parigi Moutong','Sigi','Tojo Una-Una','Palu']);
 const regions=await page.evaluate(()=>Object.keys(regionCodes));let count=0,villageCount=0;
 for(const region of regions){
   await page.evaluate(r=>openDistrict(r),region);
   await page.waitForFunction(()=>districtData&&document.querySelectorAll('#geo path[data-name]').length>0);
   const districts=await page.evaluate(()=>rows.map(r=>[r.name,r.code]));
   assert.ok(districts.length>0,region);
   if(published.has(region))assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#geo path[data-name]')].every(p=>p.style.fill!=='rgb(156, 168, 184)'&&p.style.fill!=='#9ca8b8')),region+' gray districts');
   for(const [name,code] of districts){
      await page.evaluate(([n,c])=>openVillage(n,c),[name,code]);
      await page.waitForFunction(()=>villageData&&document.querySelectorAll('#geo path[data-name]').length>0);
      const size=await page.evaluate(()=>rows.length);assert.ok(size>0,region+': '+name);villageCount+=size;count++;
      if(published.has(region)){
         const issues=await page.evaluate(()=>rows.filter(r=>!stats(r.name)).map(r=>r.name));assert.deepEqual(issues,[],region+': '+name);
         await page.evaluate(()=>select(rows[0].name)); assert.ok(await page.locator('.analysis-rank').count()>0,region+': '+name);
      }
      await page.evaluate(()=>back());
      await page.waitForFunction(()=>districtData&&document.querySelectorAll('#geo path[data-name]').length>0);
   }
 }
 assert.equal(count,177);assert.equal(villageCount,2017);assert.deepEqual(geoCalls,[]);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
