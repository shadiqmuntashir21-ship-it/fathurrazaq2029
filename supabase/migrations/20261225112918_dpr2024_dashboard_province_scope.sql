-- Public historical aggregates only. Execute with caller privileges and existing RLS.
create or replace function public.dpr2024_dashboard_scope(
  p_region text, p_district text default null, p_village text default null
) returns jsonb
language sql stable security invoker
set search_path = ''
as $$
with stations as materialized (
  select t.tps_code, t.tps_number, t.region_code, t.district, t.village, t.candidate_votes_total
  from public.dpr2024_tps t
  join public.dpr2024_datasets d on d.region_code = t.region_code and d.published
  where (t.region_code = p_region or (p_region = '72' and p_district is null and p_village is null))
    and (p_district is null or t.district = p_district)
    and (p_village is null or t.village = p_village)
    and (p_village is null or p_district is not null)
), votes as materialized (
  select v.tps_code, v.candidate_id, v.votes, c.party_number
  from public.dpr2024_votes v
  join stations s on s.tps_code = v.tps_code
  join public.dpr2024_candidates c on c.candidate_id = v.candidate_id
), candidate_max as (
  select tps_code, max(votes) as high from votes group by tps_code
), candidate_winners as (
  select v.tps_code,
    case when count(*) = 1 and max(v.votes) > 0 then min(v.candidate_id) end as winner,
    count(*) as tied
  from votes v join candidate_max m on m.tps_code = v.tps_code and m.high = v.votes
  group by v.tps_code
), party_votes as (
  select tps_code, party_number, sum(votes) as votes
  from votes group by tps_code, party_number
), party_max as (
  select tps_code, max(votes) as high from party_votes group by tps_code
), party_winners as (
  select v.tps_code,
    case when count(*) = 1 and max(v.votes) > 0 then min(v.party_number) end as winner
  from party_votes v join party_max m on m.tps_code = v.tps_code and m.high = v.votes
  group by v.tps_code
), totals as (
  select v.candidate_id, sum(v.votes) as votes
  from votes v group by v.candidate_id
), wins as (
  select winner, count(*) as count from candidate_winners
  where winner is not null group by winner
), candidate_rows as (
  select c.candidate_id, c.candidate_number, c.name, c.party_number, c.party,
    coalesce(t.votes, 0) as votes, coalesce(w.count, 0) as tps_wins
  from totals t join public.dpr2024_candidates c on c.candidate_id = t.candidate_id
  left join wins w on w.winner = t.candidate_id
)
select jsonb_build_object(
  'region_count', (select count(distinct region_code) from stations),
  'tps_count', (select count(*) from stations),
  'district_count', (select count(distinct (region_code, district)) from stations),
  'village_count', (select count(distinct (region_code, district, village)) from stations),
  'personal_votes', (select coalesce(sum(votes), 0) from totals),
  'candidates', coalesce((select jsonb_agg(to_jsonb(c) order by c.votes desc, c.candidate_id)
    from candidate_rows c), '[]'::jsonb),
  'stations', coalesce((select jsonb_agg(jsonb_build_object(
    'tps_code', s.tps_code, 'tps_number', s.tps_number, 'region_code', s.region_code,
    'district', s.district, 'village', s.village,
    'personal_votes', s.candidate_votes_total,
    'candidate_winner', cw.winner, 'party_winner', pw.winner
  ) order by s.district, s.village, s.tps_number)
  from stations s left join candidate_winners cw using (tps_code)
  left join party_winners pw using (tps_code)), '[]'::jsonb)
);
$$;
revoke all on function public.dpr2024_dashboard_scope(text,text,text) from public;
grant execute on function public.dpr2024_dashboard_scope(text,text,text) to anon, authenticated;
