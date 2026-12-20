-- Rift League: the user-facing wording that earlier migrations wrote as HSL (this app was copied from
-- Hell Sent League). Only text people read changes; internal names stay (hal.* flags, hsl-* cron jobs,
-- the HSL01 / HSL02 SQLSTATEs used inside import_apply and admin_preview_achievement).
do $$
declare
  f record;
  v text;
  v_new text;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('role_label', 'audit_summary', 'award_label', 'award_pool', 'caster_directory', 'rank_block_reason')
  loop
    v := pg_get_functiondef(f.sig);
    v_new := replace(v, 'HSL bot', 'RL bot');
    v_new := replace(v_new, 'HSL caster', 'RL caster');
    v_new := replace(v_new, 'All-HSL Team', 'All-RL Team');
    v_new := replace(v_new, 'HSL is for', 'RL is for');
    v_new := replace(v_new, 'play in HSL', 'play in RL');
    if v_new = v then
      raise exception 'rl_relabel: nothing to change in %', f.sig;
    end if;
    execute v_new;
  end loop;

  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('role_label', 'audit_summary', 'award_label', 'award_pool', 'caster_directory', 'rank_block_reason')
      and p.prosrc ~ 'HSL'
  ) then
    raise exception 'rl_relabel: HSL wording left in a relabeled function';
  end if;
end $$;

-- Starter rows that name the league.
update public.achievements
set description = replace(description, 'an HSL season', 'an RL season')
where description like '%an HSL season%';

update public.calling_cards
set description = replace(description, 'the HSL pick''em', 'the RL pick''em')
where description like '%the HSL pick''em%';
