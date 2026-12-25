'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const dashboard=require('../api/dashboard.js'),historical=require('../api/dpr2024.js');
function response(){return {code:0,body:null,headers:{},status(n){this.code=n;return this},json(v){this.body=v;return this},setHeader(k,v){this.headers[k]=v}}}
test('dashboard rejects invalid scope before contacting the database',async()=>{
 for(const query of [{region:'../'},{region:'72',district:'Palu Timur'},{region:'7271',village:'X'},{region:'7271',district:['X']}]){
  const res=response();await dashboard({method:'GET',query},res);assert.equal(res.code,400);
 }
 const res=response();await dashboard({method:'POST',query:{}},res);assert.equal(res.code,405);
});
test('batch export rejects unbounded or invalid station codes',async()=>{
 for(const query of [{codes:'x'},{codes:'7271010001001',offset:'-1'},{codes:Array(51).fill('7271010001001').join(',')}]){
  const res=response();await historical({method:'GET',query:{mode:'votes_batch',...query}},res);assert.equal(res.code,400);
 }
});
