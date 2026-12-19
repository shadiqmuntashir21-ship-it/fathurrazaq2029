create view public.dpr2024_geo_candidate
with (security_invoker = true) as
select
  t.region_code,
  t.district,
  t.village,
  c.candidate_id,
  c.party_number,
  c.party,
  c.candidate_number,
  c.name,
  count(distinct t.tps_code)::integer as tps_count,
  sum(v.votes)::bigint as personal_votes
from public.dpr2024_votes v
join public.dpr2024_tps t on t.tps_code = v.tps_code
join public.dpr2024_candidates c on c.candidate_id = v.candidate_id
group by
  t.region_code,
  t.district,
  t.village,
  c.candidate_id,
  c.party_number,
  c.party,
  c.candidate_number,
  c.name;

comment on view public.dpr2024_geo_candidate is
'Read-only village-level aggregates of candidate personal votes. Does not contain party-only ballot votes or official party totals.';

revoke all on public.dpr2024_geo_candidate from anon, authenticated;
grant select on public.dpr2024_geo_candidate to anon, authenticated;
