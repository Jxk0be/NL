-- Every RL match is at least a best-of-5 (owner, Dec 21, 2026): regular season, preseason and the
-- playoff quarterfinals and semifinals are best-of-5 (first to 3 map wins) in CDL mode order
-- (Hardpoint, S&D, Hijack, Hardpoint, S&D); the final stays best-of-7. Best-of-3 is still
-- understood by every function (matches.best_of 3), it just isn't the default any more.
--
-- Everything that counts maps already reads matches.best_of (submit_report_as, admin_set_result,
-- series_from_maps, caster_save_stats, match_results_v: a forfeit is 3–0, a double forfeit 0–3
-- each), and veto_template_for() picks the 'bo5' veto for best_of = 5. What changes:

-- 1. New matches (schedule generator, preseason, tests) are best-of-5 unless they say otherwise.
alter table public.matches alter column best_of set default 5;

-- Unplayed best-of-3 matches move too (RL had none when this ran; kept for safety).
update public.matches
   set best_of = 5
 where best_of = 3
   and status in ('scheduled', 'checkin_open')
   and not exists (select 1 from public.match_maps mm where mm.match_id = matches.id)
   and not exists (select 1 from public.report_submissions r where r.match_id = matches.id);

-- 2. The fixed mode of each map. Best-of-5 = CDL order for every stage; best-of-7 = CDL order;
--    best-of-3 keeps the old regular-season order (HP, Hijack, S&D).
create or replace function public.match_mode_slots(p_match_id uuid)
returns smallint[]
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when m.bracket_slot = 'F' or m.best_of = 7 then array[1, 3, 2, 1, 3, 2, 3]::smallint[]
    when m.best_of = 5 then array[1, 3, 2, 1, 3]::smallint[]
    when m.bracket_slot like 'QF%' then array[1, 3, 2]::smallint[]
    else array[1, 2, 3]::smallint[]
  end
  from public.matches m
  where m.id = p_match_id;
$$;

-- 3. Quarterfinals are best-of-5 like the semifinals.
create or replace function public.playoff_slots()
returns table(slot text, round smallint, sort smallint, bracket text, name text, home_src text, away_src text, best_of smallint, deadline_key text)
language sql
immutable
set search_path = ''
as $$
  select x.slot, x.round::smallint, x.sort::smallint, x.bracket, x.name, x.home_src, x.away_src, x.best_of::smallint, x.deadline_key
    from (values
      ('QF1', 1, 1, 'main',  'Quarterfinal 1', 'seed:1', 'seed:8', 5, 'R1'),
      ('QF2', 1, 2, 'main',  'Quarterfinal 2', 'seed:4', 'seed:5', 5, 'R1'),
      ('QF3', 1, 3, 'main',  'Quarterfinal 3', 'seed:2', 'seed:7', 5, 'R1'),
      ('QF4', 1, 4, 'main',  'Quarterfinal 4', 'seed:3', 'seed:6', 5, 'R1'),
      ('SF1', 2, 5, 'main',  'Semifinal 1',    'W:QF1',  'W:QF2',  5, 'R2'),
      ('SF2', 2, 6, 'main',  'Semifinal 2',    'W:QF3',  'W:QF4',  5, 'R2'),
      ('F',   3, 7, 'final', 'Final',          'W:SF1',  'W:SF2',  7, 'R3')
    ) as x(slot, round, sort, bracket, name, home_src, away_src, best_of, deadline_key);
$$;

-- 4. The league-wide series constants and the null fallback follow the new default.
create or replace function public.series_wins_needed()
returns integer language sql immutable set search_path = '' as $$ select 3 $$;

create or replace function public.series_max_maps()
returns integer language sql immutable set search_path = '' as $$ select 5 $$;

create or replace function public.wins_needed(p_best_of integer)
returns integer language sql immutable set search_path = '' as $$ select (coalesce(p_best_of, 5) + 1) / 2 $$;
