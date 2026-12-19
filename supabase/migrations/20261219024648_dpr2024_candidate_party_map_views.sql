create view public.dpr2024_candidate_map
with (security_invoker = true) as
select
  t.region_code,
  t.district,
  t.village,
  v.candidate_id,
  sum(v.votes) as votes,
  count(*)::integer as tps_count
from public.dpr2024_tps t
join public.dpr2024_votes v using (tps_code)
group by t.region_code, t.district, t.village, v.candidate_id;

create view public.dpr2024_candidate_totals
with (security_invoker = true) as
select
  c.candidate_id,
  c.party_number,
  c.party,
  c.candidate_number,
  c.name,
  coalesce(sum(v.votes), 0::bigint) as votes_total
from public.dpr2024_candidates c
left join public.dpr2024_votes v using (candidate_id)
group by c.candidate_id, c.party_number, c.party, c.candidate_number, c.name;

create view public.dpr2024_party_map
with (security_invoker = true) as
select
  t.region_code,
  t.district,
  t.village,
  c.party_number,
  c.party,
  sum(v.votes) as votes,
  count(distinct t.tps_code)::integer as tps_count
from public.dpr2024_tps t
join public.dpr2024_votes v using (tps_code)
join public.dpr2024_candidates c using (candidate_id)
group by t.region_code, t.district, t.village, c.party_number, c.party;

create view public.dpr2024_party_totals
with (security_invoker = true) as
select
  c.party_number,
  c.party,
  coalesce(sum(v.votes), 0::bigint) as votes_total
from public.dpr2024_candidates c
left join public.dpr2024_votes v using (candidate_id)
group by c.party_number, c.party;

revoke all on public.dpr2024_candidate_map, public.dpr2024_candidate_totals,
  public.dpr2024_party_map, public.dpr2024_party_totals from anon, authenticated;
grant select on public.dpr2024_candidate_map, public.dpr2024_candidate_totals,
  public.dpr2024_party_map, public.dpr2024_party_totals to anon, authenticated;
