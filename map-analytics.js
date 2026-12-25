'use strict';
/* Historical candidate-personal votes; never infer missing values or party totals. */
const MapAnalytics = (() => {
  const normalize = v => String(v || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/^(kabupaten|kab\.?|kota)\s+/,'').replace(/[^a-z0-9]/g,'');
  // Map colors approximate party identities. IDs follow KPU party numbers.
  const colors = Object.freeze({
    1:'#16834b', 2:'#a52a37', 3:'#e12229', 4:'#e6b800',
    5:'#173d78', 6:'#e97816', 7:'#168fbd', 8:'#f36b16',
    9:'#b91c1c', 10:'#b42332', 11:'#c59319', 12:'#20a8df',
    13:'#17764b', 14:'#2166c2', 15:'#db2852', 16:'#285aa5',
    17:'#178046', 24:'#98722b'
  });
  const partyColor = id => colors[Number(id)] || '#64748b';
  function tint(hex, amount) {
    const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16));
    return '#'+rgb.map(v=>Math.round(v+(255-v)*amount).toString(16).padStart(2,'0')).join('');
  }
  const candidateShade = (party,number) => tint(partyColor(party),Math.min(0.3,Math.max(0,Number(number)-1)*0.045));
  const votes = r => Number(r.personal_votes)||0;
  function summarize(records) {
    if (!records?.length) return null;
    const candidates = new Map(), parties = new Map(), places = new Map();
    let total = 0;
    for (const r of records) {
      const n=votes(r), id=String(r.candidate_id), p=String(r.party_number), place=normalize(r.district)+'|'+normalize(r.village);
      total+=n;
      if(!candidates.has(id)) candidates.set(id,{id,name:r.name,party:r.party,partyId:p,number:r.candidate_number,votes:0});
      if(!parties.has(p)) parties.set(p,{id:p,name:r.party,votes:0});
      candidates.get(id).votes+=n; parties.get(p).votes+=n;
      places.set(place,Math.max(places.get(place)||0,Number(r.tps_count)||0));
    }
    const rank = m => [...m.values()].sort((a,b)=>b.votes-a.votes||a.name.localeCompare(b.name,'id'));
    const c=rank(candidates), p=rank(parties);
    return {total,tps:[...places.values()].reduce((a,b)=>a+b,0),candidates:c,parties:p};
  }
  function leader(rows) {
    if(!rows?.length||rows[0].votes<=0) return null;
    return {entry:rows[0],tied:rows.length>1&&rows[0].votes===rows[1].votes,margin:rows.length>1?rows[0].votes-rows[1].votes:null};
  }
  function filtered(s,party,candidate) {
    if(!s) return null;
    if(candidate) return s.candidates.find(r=>r.id===candidate&&(!party||r.partyId===party))?.votes??0;
    if(party) return s.parties.find(r=>r.id===party)?.votes??0;
    return s.total;
  }
  function metric(s,mode,party='',candidate='') {
    if(!s) return null;
    const n=filtered(s,party,candidate);
    if(mode==='tps_count') return s.tps;
    if(mode==='share') return s.total&&(party||candidate)?100*n/s.total:null;
    if(mode==='margin'||mode==='party_margin') {const l=leader(mode==='margin'?s.candidates:s.parties); return l&&l.margin!==null&&s.total?100*l.margin/s.total:null;}
    if(mode==='candidate_share'||mode==='party_share'){const l=leader(mode==='candidate_share'?s.candidates:s.parties);return l&&s.total?100*l.entry.votes/s.total:null;}
    if(mode==='party_leader') return leader(s.parties);
    if(mode==='candidate_leader') return leader(s.candidates);
    return n;
  }
  function decodeGeography(groups,catalog) {
    const byId=new Map(catalog.map(c=>[Number(c.candidate_id),c])), rows=[];
    for(const [district,village,tps_count,values] of groups){
      const seen=new Set();
      for(const [id,personal_votes] of values){
        const c=byId.get(id);
        if(!c||seen.has(id)||!Number.isInteger(personal_votes)||personal_votes<0)throw Error('Invalid geography data');
        seen.add(id);
        rows.push({...c,district,village,tps_count,personal_votes});
      }
      if(seen.size!==byId.size)throw Error('Incomplete geography data');
    }
    return rows;
  }
  return {normalize,partyColor,tint,candidateShade,summarize,leader,filtered,metric,decodeGeography};
})();
if(typeof module!=='undefined') module.exports=MapAnalytics;

