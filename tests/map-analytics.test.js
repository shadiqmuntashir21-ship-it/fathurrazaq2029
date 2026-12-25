'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), M=require('../map-analytics.js');
const row=(id,party,village,votes,tps)=>({candidate_id:id,party_number:party,party:'Partai '+party,name:'Caleg '+id,candidate_number:id,district:'Palu Timur',village,personal_votes:votes,tps_count:tps});
test('aggregates candidate votes, party sums and unique TPS without duplication',()=>{
  const s=M.summarize([row(1,1,'Lolu Selatan',60,3),row(2,2,'Lolu Selatan',20,3),row(1,1,'Lolu Utara',10,2),row(2,2,'Lolu Utara',40,2)]);
  assert.equal(s.total,130);assert.equal(s.tps,5);
  assert.equal(M.leader(s.candidates).entry.id,'1');assert.equal(M.leader(s.candidates).margin,10);
  assert.equal(M.metric(s,'candidate_votes_total','2',''),60);
  assert.equal(M.metric(s,'share','1','1'),70/130*100);
  assert.equal(M.metric(s,'margin'),100*10/130);
});
test('ties and missing data are not fabricated as a win or zero',()=>{
  assert.equal(M.summarize([]),null);
  assert.equal(M.metric(null,'tps_count'),null);
  const s=M.summarize([row(1,1,'Lolu Selatan',5,1),row(2,2,'Lolu Selatan',5,1)]);
  assert.equal(M.leader(s.candidates).tied,true);
  assert.equal(M.metric(s,'margin'),0);
  assert.equal(M.leader(M.summarize([row(1,1,'X',0,1)]).candidates),null);
});
test('normalizes administrative names and preserves numeric distinctions',()=>{
  assert.equal(M.normalize('Kota Palu'),M.normalize('Palu'));
  assert.notEqual(M.normalize('Desa 1'),M.normalize('Desa 2'));
});
test('compact transfer preserves votes, TPS and candidate metadata',()=>{
  const {compactGeography}=require('../api/dpr2024.js');
  const records=[row(1,1,'Lolu Selatan',60,3),row(2,2,'Lolu Selatan',0,3),row(1,1,'Lolu Utara',5,2),row(2,2,'Lolu Utara',11,2)];
  const catalog=records.slice(0,2).map(({candidate_id,party_number,party,name,candidate_number})=>({candidate_id,party_number,party,name,candidate_number}));
  const compact=compactGeography(records);
  assert.deepEqual(M.summarize(M.decodeGeography(compact,catalog)),M.summarize(records));
  assert.throws(()=>M.decodeGeography([['X','Y',1,[[1,0]]]],catalog),/Incomplete/);
});

test('party identities and candidate shades use KPU party numbers',()=>{
  assert.equal(M.partyColor(14),'#2166c2');
  assert.equal(M.partyColor(8),'#f36b16');
  assert.equal(M.partyColor(24),'#98722b');
  assert.equal(M.candidateShade(14,1),M.partyColor(14));
  assert.notEqual(M.candidateShade(14,2),M.partyColor(14));
  assert.notEqual(M.partyColor(12),M.partyColor(14));
  assert.equal(M.partyColor(999),'#64748b');
});
