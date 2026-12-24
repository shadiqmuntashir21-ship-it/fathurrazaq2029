'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const M=require('../map-analytics.js'), snapshot=require('../data/history-snapshot-20261224.json');
const vm=require('node:vm'), fs=require('node:fs');
test('verified snapshot covers five published regions, without withheld Poso',()=>{
  assert.equal(snapshot.catalog.length,125);
  assert.deepEqual(snapshot.datasets.map(d=>d.region_code).sort(),['7203','7208','7209','7210','7271']);
  const expected={'7203':[915,144308],'7208':[1360,215274],'7209':[518,88549],'7210':[826,130445],'7271':[1072,175369]};
  let tps=0,total=0;
  for(const ds of snapshot.datasets){
    const summary=M.summarize(M.decodeGeography(snapshot.groups[ds.region_code],snapshot.catalog));
    assert.deepEqual([summary.tps,summary.total],expected[ds.region_code]);
    tps+=summary.tps;total+=summary.total;
  }
  assert.equal(tps,4691);assert.equal(total,753945);
});
test('snapshot paints results before the live API finishes, and survives API failure',async()=>{
  const nodes=new Map();
  const make=()=>({value:'',textContent:'',hidden:false,disabled:false,style:{},dataset:{},classList:{toggle(){}},setAttribute(){},replaceChildren(){},querySelector(){return null},querySelectorAll(){return []},addEventListener(){}});
  const $=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);};
  $('history-metric').value='party_leader';
  const paths=['Palu','Donggala','Parigi Moutong','Sigi','Tojo Una-Una','Poso'].map(name=>({...make(),dataset:{name}}));
  const svg={...make(),querySelectorAll:()=>paths};
  let rejectLive;
  const pending=new Promise((_,reject)=>{rejectLive=reject;});
  const ctx={MapAnalytics:M,$,Option:function(name,value){this.name=name;this.value=value;},mapMode:'history',rows:paths.map(p=>({name:p.dataset.name})),activeRegion:'',activeDistrict:'',selected:'',svg,frame:make(),list:make(),legend:make(),detail:make(),adminTab:make(),typeTab:make(),labelToggle:make(),tooltip:make(),legendItem:()=>({}),renderList(){},select(){},updateMapStyle(){},URLSearchParams,AbortSignal,console:{warn(){}},fetch:async url=>url.startsWith('/data/')?{ok:true,json:async()=>snapshot}:pending};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require.resolve('../political-map.js'),'utf8'),ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal($('h-regions').textContent,'5 / 13');
  assert.equal($('h-tps').textContent,4691..toLocaleString('id-ID'));
  assert.equal($('h-total').textContent,753945..toLocaleString('id-ID'));
  assert.equal($('history-metric').disabled,false);
  assert.notEqual(paths[0].style.fill,'#9ca8b8');
  assert.equal(paths[5].style.fill,'#9ca8b8');
  rejectLive(new Error('API unavailable'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal($('h-regions').textContent,'5 / 13');
  assert.equal($('history-retry').hidden,false);
});
