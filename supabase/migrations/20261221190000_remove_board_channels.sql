-- #team-rosters, #standings and #match-schedule are gone (owner, Dec 21, 2026): /team and /standings
-- answer those in Discord. The bot no longer keeps those boards, so forget their stored messages and
-- drop the three channel ids from Admin -> Discord's settings. Nothing else reads them.
delete from public.discord_boards where key like 'roster:%' or key like 'standings:%' or key like 'schedule:%';

update public.app_settings
   set value = value - 'rosters' - 'standings' - 'schedule'
 where key = 'discord_channels'
   and value ?| array['rosters', 'standings', 'schedule'];
