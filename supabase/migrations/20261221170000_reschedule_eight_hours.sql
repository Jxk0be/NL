-- Reschedules close 8 hours before the default time instead of 24 (owner, Dec 21, 2026; rules 6.4–6.5).
-- Covers the request and answer rules (reschedule_requests_guard, request_reschedule_as,
-- respond_reschedule_as), the bot's list of movable matches (reschedulable_matches_for) and the
-- pg_cron expiry (expire_reschedule_requests). Every '24 hours' in these five functions is this cutoff,
-- so each live definition is patched with replace() and checked.
do $$
declare
  r record;
  v_def text;
  v_new text;
  v_done int := 0;
begin
  for r in
    select p.oid, p.proname
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('reschedule_requests_guard', 'request_reschedule_as', 'respond_reschedule_as',
                         'reschedulable_matches_for', 'expire_reschedule_requests')
  loop
    v_def := pg_get_functiondef(r.oid);
    v_new := replace(replace(v_def, 'interval ''24 hours''', 'interval ''8 hours'''),
                     '24 hours before the default time', '8 hours before the default time');
    if v_new = v_def then
      raise exception 'reschedule_eight_hours: nothing to change in %', r.proname;
    end if;
    if v_new ~ '24 hours' then
      raise exception 'reschedule_eight_hours: % still mentions 24 hours', r.proname;
    end if;
    execute v_new;
    v_done := v_done + 1;
  end loop;
  if v_done <> 5 then
    raise exception 'reschedule_eight_hours: expected 5 functions, patched %', v_done;
  end if;
end;
$$;
