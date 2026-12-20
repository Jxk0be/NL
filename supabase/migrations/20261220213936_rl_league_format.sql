-- RL league format (owner, Dec 20, 2026): fixed schedules. New seasons are generated with fixed match nights
-- and times, and teams move a match only with /reschedule (both captains agree). So team scheduling and its
-- availability poll are off by default. Existing seasons are left as they are.
-- (Every new season's Upper and Open divisions are made by the site when an Admin creates the season.)

alter table public.seasons alter column team_scheduling set default false;
alter table public.seasons alter column availability_poll_enabled set default false;
