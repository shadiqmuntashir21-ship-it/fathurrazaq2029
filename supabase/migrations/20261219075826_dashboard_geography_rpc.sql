create function public.dpr2024_geography(p_region text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'region_code', region_code,
        'district', district,
        'village', village,
        'candidate_id', candidate_id,
        'party_number', party_number,
        'party', party,
        'candidate_number', candidate_number,
        'name', name,
        'tps_count', tps_count,
        'personal_votes', personal_votes
      )
      order by district, village, party_number, candidate_number
    ),
    '[]'::jsonb
  )
  from public.dpr2024_geo_candidate
  where region_code = p_region;
$$;

revoke all on function public.dpr2024_geography(text) from public;
grant execute on function public.dpr2024_geography(text) to anon, authenticated;

comment on function public.dpr2024_geography(text) is
'Returns published candidate-personal vote aggregates as one JSON array to avoid Data API row caps.';
