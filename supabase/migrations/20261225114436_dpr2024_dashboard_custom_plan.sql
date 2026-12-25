-- Public aggregates only. Explicit published-dataset checks protect this definer function.
create or replace function public.dpr2024_dashboard_scope(
  p_region text, p_district text default null, p_village text default null
) returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare result jsonb;
begin
  -- Plan for the actual geographic scope. Province and village estimates differ substantially.
  execute $query$

with stations as materialized (
  select t.tps_code, t.tps_number, t.region_code, t.district, t.village, t.candidate_votes_total,
    ctx.latitude, ctx.longitude, ctx.voters_total, ctx.voters_male, ctx.voters_female,
    ctx.users_total, ctx.valid_votes, ctx.invalid_votes
  from public.dpr2024_tps t
  left join public.dpr2024_tps_context ctx on ctx.tps_code = t.tps_code
  join public.dpr2024_datasets d on d.region_code = t.region_code and d.published
  where (t.region_code = $1 or ($1 = '72' and $2 is null and $3 is null))
    and ($2 is null or t.district = $2)
    and ($3 is null or t.village = $3)
    and ($3 is null or $2 is not null)
), candidate_winners as (
  select w.tps_code,w.candidate_winner as winner
  from public.dpr2024_station_winners w join stations s using(tps_code)
), party_winners as (
  select w.tps_code,w.party_winner as winner
  from public.dpr2024_station_winners w join stations s using(tps_code)
), totals as (
  select g.candidate_id,sum(g.personal_votes) as votes
  from public.dpr2024_geo_candidate_agg g
  join public.dpr2024_datasets d on d.region_code=g.region_code and d.published
  where (g.region_code=$1 or ($1='72' and $2 is null and $3 is null))
    and ($2 is null or g.district=$2)
    and ($3 is null or g.village=$3)
    and ($3 is null or $2 is not null)
  group by g.candidate_id
), wins as (
  select winner,count(*) as count from candidate_winners
  where winner is not null group by winner
), candidate_rows as (
  select c.candidate_id, c.candidate_number, c.name, c.party_number, c.party,
    coalesce(t.votes, 0) as votes, coalesce(w.count, 0) as tps_wins
  from totals t join public.dpr2024_candidates c on c.candidate_id = t.candidate_id
  left join wins w on w.winner = t.candidate_id
)
select jsonb_build_object(
  'wins_available', (select count(*) from candidate_winners) = (select count(*) from stations),
  'demographics', (select jsonb_build_object(
    'coverage', count(*),
    'voters_total', case when count(*) > 0 and count(voters_total) = count(*) then sum(voters_total) end,
    'voters_male', case when count(*) > 0 and count(voters_male) = count(*) then sum(voters_male) end,
    'voters_female', case when count(*) > 0 and count(voters_female) = count(*) then sum(voters_female) end,
    'users_total', case when count(*) > 0 and count(users_total) = count(*) then sum(users_total) end,
    'valid_votes', case when count(*) > 0 and count(valid_votes) = count(*) then sum(valid_votes) end,
    'invalid_votes', case when count(*) > 0 and count(invalid_votes) = count(*) then sum(invalid_votes) end
  ) from stations),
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
    'latitude', s.latitude, 'longitude', s.longitude,
    'voters_total', s.voters_total, 'voters_male', s.voters_male, 'voters_female', s.voters_female,
    'users_total', s.users_total, 'valid_votes', s.valid_votes, 'invalid_votes', s.invalid_votes,
    'candidate_winner', cw.winner, 'party_winner', pw.winner
  ) order by s.district, s.village, s.tps_number)
  from stations s left join candidate_winners cw using (tps_code)
  left join party_winners pw using (tps_code)), '[]'::jsonb)
);

  $query$ into result using p_region,p_district,p_village;
  return result;
end;
$$;
revoke all on function public.dpr2024_dashboard_scope(text,text,text) from public;
grant execute on function public.dpr2024_dashboard_scope(text,text,text) to anon, authenticated;
