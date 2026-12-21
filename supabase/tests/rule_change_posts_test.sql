-- Rule update claims (rolled back; expect: ERROR: ALL TESTS PASSED (n checks)).
do $test$
declare
  a uuid := gen_random_uuid();
  v_checks int := 0; v_n int; v_key text := 'rules:test:' || gen_random_uuid();
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, 'authenticated', 'authenticated', a || '@test.hal',
          jsonb_build_object('provider_id', '79' || lpad((floor(random() * 1e15))::bigint::text, 16, '0'), 'full_name', 'rc' || left(a::text, 6)), now(), now());

  -- 1. RLS is on and Staff can read.
  if not (select relrowsecurity from pg_class where oid = 'public.rule_change_posts'::regclass) then
    raise exception 'FAIL: RLS off';
  end if;
  if not exists (select 1 from pg_policies where tablename = 'rule_change_posts' and cmd = 'SELECT') then
    raise exception 'FAIL: no read policy';
  end if;
  v_checks := v_checks + 1;

  -- 2. The bot claims an entry once: a second claim of the same key fails.
  insert into public.rule_change_posts (key, change_date, summary) values (v_key, 'Dec 21, 2026', 'Rule 4.2 changed');
  begin
    insert into public.rule_change_posts (key, change_date, summary) values (v_key, 'Dec 21, 2026', 'again');
    raise exception 'FAIL: claimed twice';
  exception when unique_violation then null;
  end;
  v_checks := v_checks + 1;

  -- 3. Players can't read or write claims.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.rule_change_posts where key = v_key;
  if v_n <> 0 then
    reset role;
    raise exception 'FAIL: a player read a claim';
  end if;
  begin
    insert into public.rule_change_posts (key, summary) values (v_key || 'x', 'x');
    reset role;
    raise exception 'FAIL: a player wrote a claim';
  exception when insufficient_privilege then null;
  end;
  reset role;
  v_checks := v_checks + 1;

  -- 4. Anon has no access at all.
  set local role anon;
  begin
    perform 1 from public.rule_change_posts;
    reset role;
    raise exception 'FAIL: anon read claims';
  exception when insufficient_privilege then null;
  end;
  reset role;
  v_checks := v_checks + 1;

  raise exception 'ALL TESTS PASSED (% checks)', v_checks;
end;
$test$;
