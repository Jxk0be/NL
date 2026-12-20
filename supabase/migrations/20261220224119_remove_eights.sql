-- RL has no 8s (owner, Dec 20, 2026). Stop the 15-second tick that redrew 8s posts in Discord, take
-- 8s out of XP and delete the three seeded 8s achievements (nobody holds them: there were no 8s games).
-- The 8s tables and functions stay, empty and unused, because older migrations and SQL tests build on them.

do $$
begin
  if exists (select 1 from cron.job where jobname = 'bil-eights-tick') then
    perform cron.unschedule('bil-eights-tick');
  end if;
end
$$;

-- player_xp_lines joins xp_rules, so 8s games give no XP without these rows.
delete from public.xp_rules where key in ('eights_game', 'eights_win');

-- achievements_guard refuses to delete one somebody holds; nobody holds these.
delete from public.achievements
 where metric in ('eights_games', 'eights_wins', 'eights_win_streak', 'eights_peak_elo')
   and not exists (select 1 from public.player_achievements pa where pa.achievement_id = achievements.id);
