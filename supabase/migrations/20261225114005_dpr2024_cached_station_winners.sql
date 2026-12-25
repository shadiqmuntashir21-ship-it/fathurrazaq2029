-- Derived read cache. Refresh after historical imports or corrections.
create table public.dpr2024_station_winners (
  tps_code text primary key references public.dpr2024_tps(tps_code) on delete cascade,
  candidate_winner integer references public.dpr2024_candidates(candidate_id),
  party_winner integer
);
alter table public.dpr2024_station_winners enable row level security;
revoke all on public.dpr2024_station_winners from anon, authenticated;
grant select on public.dpr2024_station_winners to anon, authenticated;
create policy published_station_winners_read on public.dpr2024_station_winners
for select to anon, authenticated using (
  exists (select 1 from public.dpr2024_tps t join public.dpr2024_datasets d
    on d.region_code = t.region_code and d.published
    where t.tps_code = dpr2024_station_winners.tps_code)
);
create function public.dpr2024_refresh_station_winners() returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.dpr2024_station_winners;
  insert into public.dpr2024_station_winners(tps_code,candidate_winner,party_winner)
  with v as materialized (
    select v.tps_code,v.candidate_id,v.votes,c.party_number
    from public.dpr2024_votes v join public.dpr2024_candidates c using(candidate_id)
  ), cm as (select tps_code,max(votes) high from v group by tps_code),
  cw as (
    select v.tps_code,case when count(*)=1 and max(v.votes)>0 then min(v.candidate_id) end winner
    from v join cm on cm.tps_code=v.tps_code and cm.high=v.votes group by v.tps_code
  ), pv as (select tps_code,party_number,sum(votes) votes from v group by tps_code,party_number),
  pm as (select tps_code,max(votes) high from pv group by tps_code),
  pw as (
    select pv.tps_code,case when count(*)=1 and max(pv.votes)>0 then min(pv.party_number) end winner
    from pv join pm on pm.tps_code=pv.tps_code and pm.high=pv.votes group by pv.tps_code
  )
  select t.tps_code,cw.winner,pw.winner from public.dpr2024_tps t
    left join cw using(tps_code) left join pw using(tps_code);
end;
$$;
revoke all on function public.dpr2024_refresh_station_winners() from public, anon, authenticated;
-- Invalidate the cache on source writes so stale winners cannot be reported.
create function public.dpr2024_invalidate_station_winners() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.dpr2024_station_winners;
  return null;
end;
$$;
revoke all on function public.dpr2024_invalidate_station_winners() from public, anon, authenticated;
create trigger invalidate_station_winners_votes after insert or update or delete or truncate on public.dpr2024_votes
for each statement execute function public.dpr2024_invalidate_station_winners();
create trigger invalidate_station_winners_tps after insert or update or delete or truncate on public.dpr2024_tps
for each statement execute function public.dpr2024_invalidate_station_winners();
create trigger invalidate_station_winners_candidates after insert or update or delete or truncate on public.dpr2024_candidates
for each statement execute function public.dpr2024_invalidate_station_winners();
select public.dpr2024_refresh_station_winners();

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
  where (g.region_code=p_region or (p_region='72' and p_district is null and p_village is null))
    and (p_district is null or g.district=p_district)
    and (p_village is null or g.village=p_village)
    and (p_village is null or p_district is not null)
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
$$;
revoke all on function public.dpr2024_dashboard_scope(text,text,text) from public;
grant execute on function public.dpr2024_dashboard_scope(text,text,text) to anon, authenticated;
