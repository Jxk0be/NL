-- #sub-board posts stay up once a spot is filled (owner, Dec 21, 2026). sub_board() now also returns
-- the team's live emergency sub requests for the match (`requests`: asked / accepted / approved), and
-- keeps a row while the team still needs someone OR has any live request, so the bot can turn the post
-- into "X accepted as emergency sub" instead of deleting it. Volunteering needs needed > 0.

drop function if exists public.sub_board();

create function public.sub_board()
returns table(match_id uuid, team_id uuid, team_name text, team_tag text, team_channel_id text, opponent_name text, opponent_tag text,
              scheduled_at timestamptz, needed integer, volunteers jsonb, requests jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with upcoming as (
    select m.id, m.home_team_id, m.away_team_id, m.scheduled_at
      from public.matches m
     where m.status in ('scheduled', 'checkin_open')
       and m.scheduled_at > now()
       and m.scheduled_at < now() + interval '7 days'
       and public.esub_block_reason(m.id) is null
  ),
  sides as (
    select u.id as match_id, u.home_team_id as team_id, u.away_team_id as opp_id, u.scheduled_at from upcoming u
    union all
    select u.id, u.away_team_id, u.home_team_id, u.scheduled_at from upcoming u
  ),
  short as (
    select s.*,
           least(4 - public.available_players(s.match_id, s.team_id), 2)
             - (select count(*)::int from public.roster_requests r
                 where r.match_id = s.match_id and r.team_id = s.team_id
                   and r.type = 'emergency_sub' and r.status in ('pending', 'approved')
                   and r.player_declined_at is null) as needed,
           coalesce((
             select jsonb_agg(jsonb_build_object(
                      'user_id', p.id, 'discord_id', p.discord_id,
                      'name', coalesce(p.activision_id, p.discord_username),
                      'state', case when r.status = 'approved' then 'approved'
                                    when r.player_confirmed_at is not null then 'accepted'
                                    else 'asked' end) order by r.created_at)
               from public.roster_requests r
               join public.profiles p on p.id = r.user_id
              where r.match_id = s.match_id and r.team_id = s.team_id
                and r.type = 'emergency_sub' and r.status in ('pending', 'approved')
                and r.player_declined_at is null
           ), '[]'::jsonb) as requests
      from sides s
     where exists (select 1 from public.match_absences a where a.match_id = s.match_id and a.team_id = s.team_id)
  )
  select sh.match_id, sh.team_id, t.name, t.tag, t.discord_channel_id, o.name, o.tag, sh.scheduled_at, sh.needed,
         coalesce((
           select jsonb_agg(jsonb_build_object(
                    'user_id', p.id, 'discord_id', p.discord_id,
                    'name', coalesce(p.activision_id, p.discord_username)) order by v.created_at)
             from public.sub_volunteers v
             join public.profiles p on p.id = v.user_id
            where v.match_id = sh.match_id and v.team_id = sh.team_id
              and public.can_emergency_sub(v.user_id)
         ), '[]'::jsonb),
         sh.requests
    from short sh
    join public.teams t on t.id = sh.team_id
    join public.teams o on o.id = sh.opp_id
   where sh.needed > 0 or jsonb_array_length(sh.requests) > 0
   order by sh.scheduled_at, t.name;
$$;
revoke execute on function public.sub_board() from public, anon, authenticated;
grant execute on function public.sub_board() to service_role;

create or replace function public.volunteer_for_sub_as(p_actor uuid, p_match_id uuid, p_team_id uuid, p_available boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not p_available then
    delete from public.sub_volunteers where match_id = p_match_id and team_id = p_team_id and user_id = p_actor;
    return 'removed';
  end if;
  if not public.can_emergency_sub(p_actor) then
    raise exception 'Only players who aren''t on a team this season can be emergency subs. Finish your profile first if you haven''t.'
      using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.sub_board() b where b.match_id = p_match_id and b.team_id = p_team_id and b.needed > 0) then
    raise exception 'This team doesn''t need a sub any more.' using errcode = 'P0001';
  end if;
  insert into public.sub_volunteers (match_id, team_id, user_id) values (p_match_id, p_team_id, p_actor)
  on conflict do nothing;
  return case when found then 'added' else 'already' end;
end;
$$;
revoke execute on function public.volunteer_for_sub_as(uuid, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.volunteer_for_sub_as(uuid, uuid, uuid, boolean) to service_role;
