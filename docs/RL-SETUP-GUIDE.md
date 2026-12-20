# Rift League setup guide (what the owner does by hand)

Do the steps in this order. RL's Supabase project is **New League**, ref `uygrnvnqzihsgeulrehe`.
`docs/DEPLOY.md` still shows HSL's ref (`scyhqkkyuvtdojxyffzj`) in a few places. Use `uygrnvnqzihsgeulrehe` everywhere.

Never paste a secret into a chat. Put it in the file or dashboard named here yourself.

---

## 1. Discord server

1. Make a new Discord server for RL.
2. Turn on Developer Mode in your own Discord: **User Settings → Advanced → Developer Mode**.
   Now you can copy IDs by right-clicking a server or channel.
3. **Copy the server ID** (right-click the server icon → Copy Server ID). It's your `DISCORD_GUILD_ID`.
4. Make an invite that **never expires** (Invite People → Edit invite link → Expire After: Never). It's your `VITE_DISCORD_INVITE_URL`.

### Channels to make by hand

The paste-in text for #start-here and #rules is in `docs/discord-server-text.md`.

| Category | Channels |
|---|---|
| Info | #start-here, #rules, #announcements |
| League (only the bot posts here) | #team-rosters, #standings, #match-schedule, #results, #player-of-the-week, #achievements, #pickem, #transactions |
| Community | #general, #free-agents, #teams-recruiting, #sub-board, #clips, #suggestions |
| Support | #disputes |
| Staff (private: only RL Admin, RL Staff and the bot) | #admin-only, #audit-log, #team-applications |
| Voice | Lobby, Waiting Room, Casting Stage, Admin |

Channel permissions:
- **#free-agents:** turn off **Send Messages** for @everyone. Players use the bot's buttons in the pinned guide.
- **League channels (#results, #standings and the rest):** turn off Send Messages for @everyone. The bot posts there.
- **#disputes:** everyone can view it, but only the bot can send messages. The bot opens a private thread for each dispute.
- **Staff channels:** private. Allow the RL Admin and RL Staff roles once the bot has made them (step 6).

### What you don't make

The bot makes these itself the first time it needs them:
- **Roles:** Captain, Player, Free Agent, RL Admin, RL Staff, RL Caster, Integrity Director, one role per team, and Upper / Open division roles once a season is running.
- **Channels:** team text and voice channels, the categories Team Channels, Match Day, Match Archive, Matchups and Playoffs, #playoff-general and #integrity.

After the bot joins (step 2), go to **Server Settings → Roles** and drag the **bot's role to the top**, above every role it manages. If it's lower, it can't give those roles out or kick or ban members.

---

## 2. Discord Developer Portal (https://discord.com/developers/applications)

1. **New Application** → name it "Rift League".
2. **General Information** page:
   - **Application ID** goes in `DISCORD_APP_ID`.
   - **Public Key** goes in `DISCORD_PUBLIC_KEY`.
   - **Interactions Endpoint URL:** leave it empty for now. You set it in step 5, after the functions are deployed. Discord tests the URL when you save, so it fails until then.
3. **Bot** page:
   - **Reset Token** → copy it into `DISCORD_BOT_TOKEN`. It's shown only once. It is not the OAuth2 Client Secret.
   - **Public Bot:** OFF.
   - **Server Members Intent:** ON. Caster stats and tracking players who haven't signed in need it.
   - **Presence Intent** and **Message Content Intent:** OFF.
   - Optional: upload the RL logo as the bot's avatar.
4. **OAuth2** page (this is the website's "Sign in with Discord"):
   - **Client ID** (the same number as the Application ID) and **Client Secret** (Reset Secret → copy). Both go into Supabase in step 4. Don't put them in `.env`.
   - **Redirects → Add Redirect:** `https://uygrnvnqzihsgeulrehe.supabase.co/auth/v1/callback`
     This is Supabase's address. It's the only redirect Discord needs, for both local and live login.
5. **Invite the bot to your server.** Open this link, with your Application ID in place of `<APP_ID>`:
   ```
   https://discord.com/oauth2/authorize?client_id=<APP_ID>&scope=bot+applications.commands&permissions=361063771158
   ```
   Pick the RL server → Authorize.
   That number gives the bot: View Channels, Manage Roles, Manage Channels, Kick Members, Ban Members, Send Messages, Send Messages in Threads, Create Private Threads, Manage Threads, Manage Messages, Embed Links, Attach Files, Read Message History, Mention Everyone, Move Members and Connect.
6. Then drag the bot's role to the top (see step 1).

---

## 3. Env files on your computer

Copy the example files and fill them in yourself:
- `.env.example` → `.env` (repo root)
- `apps/web/.env.example` → `apps/web/.env.local`

### `.env` (repo root: scripts and the Supabase CLI)

| Variable | Where to find it |
|---|---|
| `SUPABASE_PROJECT_REF` | `uygrnvnqzihsgeulrehe` (already in the example) |
| `SUPABASE_URL` | `https://uygrnvnqzihsgeulrehe.supabase.co` (already in the example) |
| `SUPABASE_PUBLISHABLE_KEY` | https://supabase.com/dashboard/project/uygrnvnqzihsgeulrehe/settings/api-keys → publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page → **Secret key**. Never put it in a `VITE_` variable or on Netlify |
| `DISCORD_APP_ID` | Developer Portal → General Information → Application ID |
| `DISCORD_PUBLIC_KEY` | Developer Portal → General Information → Public Key |
| `DISCORD_BOT_TOKEN` | Developer Portal → Bot → Reset Token |
| `DISCORD_GUILD_ID` | Right-click the server → Copy Server ID |
| `GEMINI_API_KEY` (optional) | https://aistudio.google.com → Get API key, on a Google project **without billing**. Powers the "Read" button for caster scoreboard screenshots |
| `SITE_URL` | Your Netlify URL once you have it (step 7). Until then: `http://localhost:5174` |

### `apps/web/.env.local` (the website; everything here is public)

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://uygrnvnqzihsgeulrehe.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The publishable key (the same as above) |
| `VITE_DISCORD_INVITE_URL` | Your never-expiring invite |
| `VITE_DISCORD_GUILD_ID` (optional) | The server ID |
| `VITE_SITE_URL` | The Netlify URL, no trailing slash. Empty is fine locally |

---

## 4. Supabase: Discord login

1. **Authentication → Sign In / Providers → Discord:**
   - Turn it on.
   - Paste the OAuth2 **Client ID** and **Client Secret** from the Developer Portal.
   - Save.
2. **Authentication → URL Configuration:**
   - **Site URL:** `http://localhost:5174` for now. Change it to your Netlify URL at launch.
   - **Redirect URLs**, add:
     - `http://localhost:5174/auth/callback`
     - later, `https://<your-netlify-site>/auth/callback` (keep the localhost one)

Test it: `pnpm dev`, open http://localhost:5174 and sign in with Discord.

---

## 5. Supabase: bot functions, secrets and Vault

Run these from the repo root, in PowerShell.

1. **Function secrets.** This reads `.env`, so the values never appear on screen. The CLI skips the `SUPABASE_*` lines.
   ```
   npx supabase secrets set --project-ref uygrnvnqzihsgeulrehe --env-file .env
   ```
2. **Deploy the functions:**
   ```
   npx supabase functions deploy discord-interactions discord-scheduler discord-sync read-scoreboard --no-verify-jwt --project-ref uygrnvnqzihsgeulrehe --use-api --yes
   ```
3. **Vault:** open the SQL editor (https://supabase.com/dashboard/project/uygrnvnqzihsgeulrehe/sql/new). Paste the contents of `supabase/snippets/setup_discord_sync.sql` and run it. It makes `discord_sync_url` and a random `discord_sync_secret`. Until it runs, roles and channels never sync.
4. **Interactions Endpoint URL:** back in Developer Portal → General Information, set it to:
   ```
   https://uygrnvnqzihsgeulrehe.supabase.co/functions/v1/discord-interactions
   ```
   Save. Discord tests it and should accept it.
5. **Register the slash commands:**
   ```
   pnpm commands:register
   ```

---

## 6. Make yourself Admin, then wire up the channels

1. Sign in on the site once with Discord.
2. In the SQL editor, run `supabase/snippets/make_owner.sql`. Read it first: you may need to put your Discord name or ID into it.
3. On the site: **Control center → Discord → Channels.** For each channel, right-click it in Discord → Copy Channel ID, then paste it into its slot:
   - #announcements, #results, #admin-only, #audit-log
   - #free-agents (lfg), #teams-recruiting, #disputes
   - #team-rosters, #standings, #match-schedule, #sub-board, #player-of-the-week
   - #achievements, #pickem, #transactions, #team-applications
4. Press **Full resync**. This makes the roles and categories.
5. Press **Post channel guides**. This pins the bot's guide in each channel.
6. Now give the staff channels access for RL Admin and RL Staff (step 1).
7. Test in Discord: `/ping` and `/help`.

---

## 7. Netlify (the live website)

1. Push the repo to GitHub (private is fine).
2. Netlify → **Add new site → Import from Git** → pick the repo. It reads `netlify.toml` by itself: build `pnpm --filter web build`, publish `apps/web/dist`.
3. **Site configuration → Environment variables.** Add these, with scopes that include **Builds, Functions and Edge Functions** (the link previews need them):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `VITE_DISCORD_INVITE_URL`
   - `VITE_DISCORD_GUILD_ID`
   - `VITE_DISCORD_EIGHTS_URL`
   - `VITE_SITE_URL`

   Nothing secret goes here.
4. Deploy, then note the URL (for example `https://riftleague.netlify.app`, or rename it under Site configuration → Change site name).
5. Set `VITE_SITE_URL` to that URL and redeploy.
6. Point everything else at the live URL:
   - **Supabase → URL Configuration:** Site URL = the Netlify URL. Add `https://<site>/auth/callback` to Redirect URLs.
   - **Function secret:**
     ```
     npx supabase secrets set --project-ref uygrnvnqzihsgeulrehe SITE_URL=https://<site>
     ```
     Also update `SITE_URL` in `.env`.
   - If you use a custom domain later, repeat these three for the new domain.

### Optional: GitHub Actions (auto-deploy the database and functions on push)

Repo → Settings → Secrets and variables → Actions → **Repository secrets**:
- `SUPABASE_ACCESS_TOKEN`: https://supabase.com/dashboard/account/tokens → Generate new token
- `SUPABASE_PROJECT_REF`: `uygrnvnqzihsgeulrehe`
- `SUPABASE_DB_PASSWORD`: https://supabase.com/dashboard/project/uygrnvnqzihsgeulrehe/database/settings (reset it there if you don't know it)

---

## 8. Before Season 1

- **Control center → Season → New season.** It comes with the Upper and Open divisions and fixed schedules.
- Set the match nights and time, dates and roster lock, then open signups.
- Decide on the pick'em prize card (Season 1 Oracle) or drop it.
- Check the rulebook text in `rules/rulebook.md` once more.
