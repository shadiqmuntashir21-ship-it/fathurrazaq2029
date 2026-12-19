create table public.dpr2024_geo_candidate_agg (
  region_code text not null references public.dpr2024_datasets(region_code),
  district text not null,
  village text not null,
  candidate_id integer not null references public.dpr2024_candidates(candidate_id),
  party_number integer not null,
  party text not null,
  candidate_number integer not null,
  name text not null,
  tps_count integer not null check (tps_count >= 0),
  personal_votes bigint not null check (personal_votes >= 0),
  primary key (region_code, district, village, candidate_id)
);

insert into public.dpr2024_geo_candidate_agg (
  region_code, district, village, candidate_id, party_number, party,
  candidate_number, name, tps_count, personal_votes
)
select
  region_code, district, village, candidate_id, party_number, party,
  candidate_number, name, tps_count, personal_votes
from public.dpr2024_geo_candidate;

create index dpr2024_geo_candidate_agg_region_idx
on public.dpr2024_geo_candidate_agg(region_code, district, village);

alter table public.dpr2024_geo_candidate_agg enable row level security;
revoke all on public.dpr2024_geo_candidate_agg from anon, authenticated;
grant select on public.dpr2024_geo_candidate_agg to anon, authenticated;

create policy historical_geo_candidate_read
on public.dpr2024_geo_candidate_agg
for select to anon, authenticated
using (
  exists (
    select 1
    from public.dpr2024_datasets d
    where d.region_code = dpr2024_geo_candidate_agg.region_code
      and d.published
  )
);

comment on table public.dpr2024_geo_candidate_agg is
'Read-only derived cache for fast map delivery. Rebuild after importing or correcting source vote rows.';

create or replace function public.dpr2024_geography(p_region text)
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
  from public.dpr2024_geo_candidate_agg
  where region_code = p_region;
$$;
