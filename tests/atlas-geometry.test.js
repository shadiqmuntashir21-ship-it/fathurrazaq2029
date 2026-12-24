'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{gunzipSync}=require('node:zlib'),M=require('../map-analytics.js');
const root=path.join(__dirname,'..'),dir=path.join(root,'data/geo/atlas');
const bundles=fs.readdirSync(dir).filter(x=>/^region-.*\.json$/.test(x)).map(f=>JSON.parse(gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')).data,'base64')).toString()));
test('complete local atlas: 13 regions, 177 districts and 2017 unique villages',()=>{
 assert.equal(bundles.length,13);
 let districts=0,villages=0;const codes=new Set(),names=new Set();
 for(const b of bundles){districts+=b.districts.features.length;assert.equal(Object.keys(b.villages).length,b.districts.features.length);
  for(const d of b.districts.features){const c=d.properties.kdcpum;assert.ok(!codes.has(c));codes.add(c);const fc=b.villages[c];assert.ok(fc.features.length);assert.equal(fc.district_code,c);
   for(const f of fc.features){const p=f.properties;assert.equal(p.district_code,c);assert.ok(p.code.startsWith(c+'.'));assert.ok(!codes.has(p.code));codes.add(p.code);const key=c+'|'+M.normalize(p.name);assert.ok(!names.has(key));names.add(key);villages++}
  }
 }
 assert.equal(districts,177);assert.equal(villages,2017);
});
test('every published historical village matches exactly one shape, no new vote data inferred',()=>{
 const snap=require('../data/history-snapshot-20261224.json');let matches=0;
 for(const b of bundles){const rc=b.districts.features[0].properties.kdcpum.slice(0,5).replace('.','');if(!snap.groups[rc])continue;
  const keys=new Set();
  for(const d of b.districts.features)for(const f of b.villages[d.properties.kdcpum].features)keys.add(M.normalize(d.properties.wadmkc)+'|'+M.normalize(f.properties.name));
  const groups=snap.groups[rc];assert.equal(groups.length,keys.size);
  for(const [d,v] of groups){assert.ok(keys.has(M.normalize(d)+'|'+M.normalize(v)),rc+' '+d+' '+v);matches++}
 }
 assert.equal(matches,818);
});
test('actual app drill-down loader renders all regions and districts without calling geographic APIs',async()=>{
 const vm=require('node:vm'),nodes=new Map();
 const make=()=>({children:[],value:'',textContent:'',dataset:{},style:{},hidden:false,classList:{toggle(){},remove(){},contains(){return false}},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(){},addEventListener(){},querySelectorAll(){return []}});
 const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)},createElement:make,createElementNS:make,querySelector:make,dispatchEvent(){}};
 const apiCalls=[],ctx={document:doc,Event,URL,URLSearchParams,AbortSignal,Blob,Response,DecompressionStream,Uint8Array,atob,console,matchMedia:()=>({matches:false}),fetch:async url=>{
   if(url.startsWith('/api/')){apiCalls.push(url);return {ok:false,status:503}}
   try{return {ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,url.slice(1)),'utf8'))}}catch{return {ok:false,status:404}}
 }};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),ctx);
 await new Promise(r=>setImmediate(r));
 const res=await vm.runInContext(`(async()=>{let dc=0,vc=0;const bad=[];for(const r of names){await openDistrict(r);if(!districtData||!rows.length)throw Error('Missing '+r);const districts=rows.slice();for(const d of districts){await openVillage(d.name,d.code);if(!villageData||!rows.length)throw Error('Missing '+d.name);dc++;vc+=rows.length;if(msg.hidden!==true)bad.push(d.name);await back()}}return {dc,vc,bad}})()`,ctx);
 assert.equal(res.dc,177);assert.equal(res.vc,2017);assert.equal(res.bad.length,0);assert.deepEqual(apiCalls,[]);
});
