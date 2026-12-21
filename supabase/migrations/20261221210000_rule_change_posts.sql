-- Rule updates in Discord (owner, Dec 21, 2026): every new "Recent changes" entry in the rulebook is
-- announced once in #announcements with links to the rules it names and a Captain ping. The bot reads
-- the entries from the deployed site (/rule-changes.json, built from rules/rulebook.md) and claims each
-- one here before posting, so overlapping scheduler runs never post twice.
--
-- key = 'rules:<date>:<rule numbers>' (or 'text:<date>:<hash>' for an entry with no rule numbers), so
-- fixing a typo in an entry doesn't post it again. baseline = true marks entries that were already in
-- the rulebook when this started (or too old to announce): recorded, never posted.
create table public.rule_change_posts (
  key text primary key check (char_length(key) between 1 and 300),
  change_date text,
  summary text not null check (char_length(summary) <= 1000),
  baseline boolean not null default false,
  discord_channel_id text,
  discord_message_id text,
  posted_at timestamptz not null default now()
);
create index rule_change_posts_recent_idx on public.rule_change_posts (posted_at desc);

alter table public.rule_change_posts enable row level security;
create policy "admins read rule change posts" on public.rule_change_posts
  for select to authenticated using ((select public.is_admin()));
-- Writes: the bot (service role) only.
revoke all on public.rule_change_posts from anon, authenticated;
grant select on public.rule_change_posts to authenticated;
