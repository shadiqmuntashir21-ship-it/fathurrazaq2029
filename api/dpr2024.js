'use strict';
const REGION=/^[0-9]{4}$/, TPS=/^[0-9]{13}$/, NAME=/^[\p{L}\p{M}\p{N} .()'’-]{1,80}$/u;
module.exports=async function(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'Metode tidak tersedia'});
  const {mode='datasets',region,district,village,tps}=req.query;
  let table, params, paged=false;
  if(mode==='datasets'){table='dpr2024_datasets';params={select:'region_code,region_name,source_filename,source_note',order:'region_name'};}
  else if(mode==='catalog'){table='dpr2024_candidates';params={select:'candidate_id,party_number,party,candidate_number,name',order:'party_number,candidate_number',limit:'500'};}
  else if(mode==='geography'&&typeof region==='string'&&REGION.test(region)){table='dpr2024_geo_candidate';paged=true;params={select:'region_code,district,village,candidate_id,party_number,party,candidate_number,name,tps_count,personal_votes',region_code:'eq.'+region,order:'district,village,party_number,candidate_number'};}
  else if(mode==='locations'&&typeof region==='string'&&REGION.test(region)){table='dpr2024_locations';params={select:'district,village,tps_count,candidate_votes_total',region_code:'eq.'+region,order:'district,village',limit:'1000'};}
  else if(mode==='stations'&&typeof region==='string'&&REGION.test(region)&&typeof district==='string'&&NAME.test(district)&&typeof village==='string'&&NAME.test(village)){table='dpr2024_tps';params={select:'tps_code,tps_number,source_page,candidate_votes_total',region_code:'eq.'+region,district:'eq.'+district,village:'eq.'+village,order:'tps_number',limit:'1000'};}
  else if(mode==='results'&&typeof tps==='string'&&TPS.test(tps)){table='dpr2024_votes';params={select:'candidate_id,votes,dpr2024_candidates(party_number,party,candidate_number,name)',tps_code:'eq.'+tps,order:'candidate_id',limit:'1000'};}
  else return res.status(400).json({error:'Parameter tidak valid'});
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)return res.status(503).json({error:'Koneksi database belum dikonfigurasi'});
  try{
    const read=async(offset=0)=>{const endpoint=new URL('/rest/v1/'+table,url),query={...params};if(paged){query.limit='1000';query.offset=String(offset)}endpoint.search=new URLSearchParams(query).toString();const r=await fetch(endpoint,{headers:{apikey:key,Accept:'application/json',Prefer:paged?'count=exact':''},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Supabase HTTP '+r.status);const rows=await r.json();if(!Array.isArray(rows))throw Error('Format data tidak valid');const range=r.headers.get('content-range')||'',total=Number(range.split('/')[1]);return {rows,total:Number.isFinite(total)?total:null}};
    const first=await read(),parts=[first.rows];if(paged&&first.rows.length===1000){const offsets=[];if(first.total!==null){if(first.total>10000)throw Error('Dataset melebihi batas aman');for(let offset=1000;offset<first.total;offset+=1000)offsets.push(offset)}else{for(let offset=1000;offset<10000;offset+=1000)offsets.push(offset)}const extra=await Promise.all(offsets.map(read));for(const page of extra){parts.push(page.rows);if(first.total===null&&page.rows.length<1000)break}}
    const data=parts.flat();
    res.setHeader('Cache-Control','public, s-maxage=120, stale-while-revalidate=600');
    res.setHeader('X-DPR-Vote-Scope','candidate-personal-only');
    return res.status(200).json(data);
  }catch(err){console.warn('Historical database request failed',err.message);return res.status(502).json({error:'Data historis sementara tidak tersedia'});}
};
