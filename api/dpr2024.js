'use strict';
const REGION=/^[0-9]{4}$/, TPS=/^[0-9]{13}$/, NAME=/^[\p{L}\p{M}\p{N} .()'’-]{1,80}$/u;
function compactGeography(rows){
  const groups=new Map();
  for(const row of rows){
    const key=JSON.stringify([row.district,row.village]);
    if(!groups.has(key))groups.set(key,[row.district,row.village,Number(row.tps_count),[]]);
    const group=groups.get(key);
    if(group[2]!==Number(row.tps_count))throw Error('Inconsistent TPS coverage');
    group[3].push([Number(row.candidate_id),Number(row.personal_votes)]);
  }
  return [...groups.values()];
}
module.exports=async function(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'Metode tidak tersedia'});
  const {mode='datasets',region,district,village,tps}=req.query;
  let table, params;
  if(mode==='datasets'){table='dpr2024_datasets';params={select:'region_code,region_name,source_filename,source_note,imported_at',order:'region_name'};}
  else if(mode==='catalog'){table='dpr2024_candidates';params={select:'candidate_id,party_number,party,candidate_number,name',order:'party_number,candidate_number',limit:'500'};}
  else if((mode==='geography'||mode==='geography_compact')&&typeof region==='string'&&REGION.test(region)){table='rpc/dpr2024_geography';params={p_region:region};}
  else if(mode==='locations'&&typeof region==='string'&&REGION.test(region)){table='dpr2024_locations';params={select:'district,village,tps_count,candidate_votes_total',region_code:'eq.'+region,order:'district,village',limit:'1000'};}
  else if(mode==='stations'&&typeof region==='string'&&REGION.test(region)&&typeof district==='string'&&NAME.test(district)&&typeof village==='string'&&NAME.test(village)){table='dpr2024_tps';params={select:'tps_code,tps_number,source_page,candidate_votes_total',region_code:'eq.'+region,district:'eq.'+district,village:'eq.'+village,order:'tps_number',limit:'1000'};}
  else if(mode==='station'&&typeof tps==='string'&&TPS.test(tps)){table='dpr2024_tps';params={select:'tps_code,tps_number,region_code,district,village',tps_code:'eq.'+tps,limit:'1'};}
  else if(mode==='votes_batch'&&typeof req.query.codes==='string'){
    const codes=req.query.codes.split(','),offset=Number(req.query.offset||0);
    if(!codes.length||codes.length>50||new Set(codes).size!==codes.length||codes.some(c=>!TPS.test(c))||
       !Number.isInteger(offset)||offset<0||offset>10000)return res.status(400).json({error:'Batch TPS tidak valid'});
    table='dpr2024_votes';params={select:'tps_code,candidate_id,votes',tps_code:'in.('+codes.join(',')+')',
      order:'tps_code,candidate_id',limit:'1000',offset:String(offset)};
  }
  else if(mode==='results'&&typeof tps==='string'&&TPS.test(tps)){table='dpr2024_votes';params={select:'candidate_id,votes,dpr2024_candidates(party_number,party,candidate_number,name)',tps_code:'eq.'+tps,order:'candidate_id',limit:'1000'};}
  else return res.status(400).json({error:'Parameter tidak valid'});
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)return res.status(503).json({error:'Koneksi database belum dikonfigurasi'});
  try{
    const endpoint=new URL('/rest/v1/'+table,url);endpoint.search=new URLSearchParams(params).toString();const r=await fetch(endpoint,{headers:{apikey:key,Accept:'application/json'},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Supabase HTTP '+r.status);const data=await r.json();if(!Array.isArray(data))throw Error('Format data tidak valid');
    res.setHeader('Cache-Control','public, s-maxage=120, stale-while-revalidate=600');
    res.setHeader('X-DPR-Vote-Scope','candidate-personal-only');
    return res.status(200).json(mode==='geography_compact'?compactGeography(data):data);
  }catch(err){console.warn('Historical database request failed',err.message);return res.status(502).json({error:'Data historis sementara tidak tersedia'});}
};
module.exports.compactGeography=compactGeography;
