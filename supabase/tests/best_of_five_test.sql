-- Best-of-5 by default (migration best_of_five, Dec 21, 2026). Rolled back;
-- expect: ERROR: ALL TESTS PASSED (n checks).

-- A report with each map in CDL order: scores is [home1, away1, home2, away2, ...]; no screenshots.
create or replace function pg_temp.rep5(p_scores int[], p_modes uuid[], p_map uuid) returns jsonb language plpgsql as $$
declare
  v_maps jsonb := '[]';
  n int;
begin
  for n in 1 .. array_length(p_scores, 1) / 2 loop
    v_maps := v_maps || jsonb_build_object(
      'number', n, 'mode_id', p_modes[n], 'map_id', p_map,
      'home_score', p_scores[2 * n - 1], 'away_score', p_scores[2 * n], 'screenshots', '[]'::jsonb);
  end loop;
  return jsonb_build_object('maps', v_maps);
end;
$$;

do $test$
declare
  u uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(),
                    gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  x uuid;
  v_season uuid;
  v_a uuid; v_b uuid;
  v_hp uuid; v_hj uuid; v_snd uuid; v_map uuid;
  v_m uuid; v_short uuid; v_ff uuid;
  v_cdl uuid[];
  m public.matches;
  v_n int;
  v_checks int := 0;
begin
  foreach x in array u loop
    insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    values (x, 'authenticated', 'authenticated', x || '@test.hal', jsonb_build_object('provider_id', 'd-' || x, 'full_name', 'b5' || left(x::text, 6)), now(), now());
  end loop;
  update public.profiles set cod_rank = 'gold', activision_id = 'b5' || left(id::text, 6) || '#1234567' where id = any (u);

  select id into v_season from public.seasons where status in ('signups', 'regular', 'playoffs');
  if v_season is null then
    insert into public.seasons (name, status) values ('Bo5 ' || gen_random_uuid(), 'regular') returning id into v_season;
  end if;
  update public.seasons set status = 'regular' where id = v_season;

  insert into public.teams (season_id, name, tag, captain_id, status) values (v_season, 'Five A ' || left(gen_random_uuid()::text, 4), 'FVA', u[1], 'approved') returning id into v_a;
  insert into public.teams (season_id, name, tag, captain_id, status) values (v_season, 'Five B ' || left(gen_random_uuid()::text, 4), 'FVB', u[5], 'approved') returning id into v_b;
  insert into public.team_members (team_id, user_id) values (v_a, u[2]), (v_a, u[3]), (v_a, u[4]), (v_b, u[6]), (v_b, u[7]), (v_b, u[8]);

  -- Three throwaway modes in the three series slots: 1 = HP, 2 = Hijack, 3 = S&D.
  update public.game_modes set series_slot = null;
  insert into public.game_modes (name, series_slot) values ('HP ' || gen_random_uuid(), 1) returning id into v_hp;
  insert into public.game_modes (name, series_slot) values ('HJ ' || gen_random_uuid(), 2) returning id into v_hj;
  insert into public.game_modes (name, series_slot) values ('SND ' || gen_random_uuid(), 3) returning id into v_snd;
  insert into public.maps (name) values ('Five ' || gen_random_uuid()) returning id into v_map;
  insert into public.map_modes (map_id, mode_id) values (v_map, v_hp), (v_map, v_hj), (v_map, v_snd);
  v_cdl := array[v_hp, v_snd, v_hj, v_hp, v_snd];

  -- 1. The constants and the default.
  if public.series_wins_needed() <> 3 or public.series_max_maps() <> 5 or public.wins_needed(null) <> 3 or public.wins_needed(7) <> 4 or public.wins_needed(3) <> 2 then
    raise exception 'FAIL: series constants';
  end if;
  v_checks := v_checks + 1;

  insert into public.matches (season_id, week, home_team_id, away_team_id, default_at, scheduled_at)
  values (v_season, 1, v_a, v_b, now() - interval '1 hour', now() - interval '1 hour') returning id into v_m;
  select * into m from public.matches where id = v_m;
  if m.best_of <> 5 then raise exception 'FAIL: a new match is best of %', m.best_of; end if;
  v_checks := v_checks + 1;

  -- 2. CDL mode order, the best-of-5 veto, and best-of-5 quarterfinals.
  if public.match_mode_slots(v_m) <> array[1, 3, 2, 1, 3]::smallint[] then
    raise exception 'FAIL: mode order %', public.match_mode_slots(v_m);
  end if;
  if public.match_mode_for(v_m, 2) <> v_snd or public.match_mode_for(v_m, 4) <> v_hp then raise exception 'FAIL: match_mode_for'; end if;
  if public.veto_template_for(m) <> 'bo5' then raise exception 'FAIL: veto template %', public.veto_template_for(m); end if;
  if exists (select 1 from public.playoff_slots() where slot like 'QF%' and best_of <> 5)
     or (select best_of from public.playoff_slots() where slot = 'F') <> 7 then
    raise exception 'FAIL: playoff best-ofs';
  end if;
  v_checks := v_checks + 1;

  -- 3. Two maps aren't a series; a map in the wrong mode is refused.
  begin
    perform public.submit_report_as(u[1], v_m, pg_temp.rep5(array[250, 200, 6, 3], v_cdl, v_map), 'site');
    raise exception 'FAIL: two maps accepted';
  exception when others then
    if sqlerrm not like 'A series is 3 to 5 maps%' then raise; end if;
  end;
  begin
    perform public.submit_report_as(u[1], v_m, pg_temp.rep5(array[250, 200, 6, 3, 3, 2], array[v_hp, v_hj, v_snd], v_map), 'site');
    raise exception 'FAIL: wrong mode on map 2 accepted';
  exception when others then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  begin
    perform public.submit_report_as(u[1], v_m, pg_temp.rep5(array[250, 200, 6, 3, 3, 2, 250, 100], array[v_hp, v_snd, v_hj, v_hp], v_map), 'site');
    raise exception 'FAIL: a map after 3–0 accepted';
  exception when others then
    if sqlerrm like 'FAIL:%' then raise; end if;
  end;
  v_checks := v_checks + 1;

  -- 4. Two agreeing 3–2 reports confirm the series.
  perform public.submit_report_as(u[1], v_m, pg_temp.rep5(array[250, 200, 3, 6, 3, 2, 220, 250, 6, 4], v_cdl, v_map), 'site');
  perform public.submit_report_as(u[5], v_m, pg_temp.rep5(array[250, 200, 3, 6, 3, 2, 220, 250, 6, 4], v_cdl, v_map), 'site');
  select * into m from public.matches where id = v_m;
  select count(*) into v_n from public.match_maps where match_id = v_m;
  if m.status <> 'confirmed' or m.home_series <> 3 or m.away_series <> 2 or m.winner_team_id <> v_a or v_n <> 5 then
    raise exception 'FAIL: 3–2 not confirmed: % %–% (% maps)', m.status, m.home_series, m.away_series, v_n;
  end if;
  v_checks := v_checks + 1;

  -- 5. A forfeit counts 3–0 and a double forfeit 0–3 for both.
  insert into public.matches (season_id, week, home_team_id, away_team_id, default_at, scheduled_at, status, forfeit_team_id, winner_team_id)
  values (v_season, 2, v_a, v_b, now() - interval '1 day', now() - interval '1 day', 'forfeit', v_b, v_a) returning id into v_ff;
  if (select maps_won from public.match_results_v where match_id = v_ff and team_id = v_a) <> 3
     or (select maps_lost from public.match_results_v where match_id = v_ff and team_id = v_b) <> 3 then
    raise exception 'FAIL: forfeit is not 3–0';
  end if;
  insert into public.matches (season_id, week, home_team_id, away_team_id, default_at, scheduled_at, status, double_forfeit)
  values (v_season, 3, v_a, v_b, now() - interval '1 day', now() - interval '1 day', 'forfeit', true) returning id into v_short;
  if exists (select 1 from public.match_results_v where match_id = v_short and (maps_lost <> 3 or maps_won <> 0 or won)) then
    raise exception 'FAIL: double forfeit is not 0–3';
  end if;
  v_checks := v_checks + 1;

  -- 6. A best-of-3 still works as before (older matches).
  update public.matches set best_of = 3 where id = v_short;
  if public.match_mode_slots(v_short) <> array[1, 2, 3]::smallint[] then raise exception 'FAIL: best-of-3 mode order'; end if;
  if (select maps_lost from public.match_results_v where match_id = v_short limit 1) <> 2 then raise exception 'FAIL: best-of-3 double forfeit'; end if;
  v_checks := v_checks + 1;

  raise exception 'ALL TESTS PASSED (% checks)', v_checks;
end;
$test$;
