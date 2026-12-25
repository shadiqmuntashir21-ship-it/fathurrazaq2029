-- Optional verified TPS aggregates and coordinates. No values are inferred or seeded.
create table public.dpr2024_tps_context (
  tps_code text primary key references public.dpr2024_tps(tps_code),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  voters_total integer check (voters_total >= 0),
  voters_male integer check (voters_male >= 0),
  voters_female integer check (voters_female >= 0),
  users_total integer check (users_total >= 0),
  valid_votes integer check (valid_votes >= 0),
  invalid_votes integer check (invalid_votes >= 0),
  source_reference text not null,
  recorded_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);
alter table public.dpr2024_tps_context enable row level security;
revoke all on public.dpr2024_tps_context from anon, authenticated;
grant select on public.dpr2024_tps_context to anon, authenticated;
create policy published_tps_context_read on public.dpr2024_tps_context
for select to anon, authenticated using (
  exists (select 1 from public.dpr2024_tps t join public.dpr2024_datasets d
    on d.region_code = t.region_code and d.published
    where t.tps_code = dpr2024_tps_context.tps_code)
);

-- Public historical aggregates only. Execute with caller privileges and existing RLS.
create or replace function public.dpr2024_dashboard_scope(
  p_region text, p_district text default null, p_village text default null
) returns jsonb
language sql stable security invoker
set search_path = ''
as $$
with stations as materialized (
  select t.tps_code, t.tps_number, t.region_code, t.district, t.village, t.candidate_votes_total,
    ctx.latitude, ctx.longitude, ctx.voters_total, ctx.voters_male, ctx.voters_female,
    ctx.users_total, ctx.valid_votes, ctx.invalid_votes
  from public.dpr2024_tps t
  left join public.dpr2024_tps_context ctx on ctx.tps_code = t.tps_code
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
$$;
revoke all on function public.dpr2024_dashboard_scope(text,text,text) from public;
grant execute on function public.dpr2024_dashboard_scope(text,text,text) to anon, authenticated;
