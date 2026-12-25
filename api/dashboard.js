'use strict';
module.exports=async function(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'Metode tidak tersedia'});
  const {region='7271',district,village}=req.query;
  const name=/^[\p{L}\p{M}\p{N} .()'’-]{1,80}$/u;
  if(typeof region!=='string'||!(/^(72|72[0-9]{2})$/.test(region))||
     (district!==undefined&&(typeof district!=='string'||!name.test(district)))||
     (village!==undefined&&(typeof village!=='string'||!name.test(village)||!district))||
     (region==='72'&&(district||village)))return res.status(400).json({error:'Wilayah tidak valid'});
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)return res.status(503).json({error:'Koneksi database belum dikonfigurasi'});
  try{
    const response=await fetch(new URL('/rest/v1/rpc/dpr2024_dashboard_scope',url),{
      method:'POST',headers:{apikey:key,'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({p_region:region,p_district:district||null,p_village:village||null}),
      signal:AbortSignal.timeout(55000)
    });
    if(!response.ok)throw Error('Database HTTP '+response.status);
    const data=await response.json();
    if(!data||!Array.isArray(data.candidates)||!Array.isArray(data.stations))throw Error('Format data tidak valid');
    res.setHeader('Cache-Control','public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).json(data);
  }catch(error){
    console.warn('Dashboard scope unavailable',error.message);
    return res.status(502).json({error:'Ringkasan database sementara tidak tersedia'});
  }
};
