# daily-streak-counter (Next.js + Neon + Vercel)

A tiny, self-hosted streak tracker you can embed in Notion. Each streak
lives at its own path — visit `/morning` or `/night`, tap the checkmark
once a day, and it tracks your current streak, your longest streak, and
your next milestone. This app calls each of those paths a **dstreak**
(short for "daily streak") — `/morning` is "the morning dstreak."

Visitors can view streaks by default. Only the confirmed owner can check in
or edit settings. Sign in with email and password through Neon Auth.

See the [Habiting sync roadmap](ROADMAP.md) for planned API and MCP integration.

> This is the Next.js/Neon/Vercel version of the app. There's also a
> Cloudflare Workers version on the `cloudflare-worker` branch, if you'd
> rather use that stack instead.

## Running your own copy

1. Create a Neon Postgres project. Run [db/schema.sql](db/schema.sql) as the
   database owner in the SQL editor. The old Supabase scripts are historical.
2. Enable Neon Auth with email and password. Require verified email, disable
   public signup, and add your deployment origin to trusted domains.
3. Provision a verified owner in Neon Auth and copy the user ID. Only this ID
   can edit streaks. Missing owner configuration leaves the app read-only.
4. Copy `.env.example` to `.env.local`. Set `DATABASE_URL` to the server-only
   Neon connection string, `NEON_AUTH_BASE_URL` to the Neon Auth URL ending in
   `/auth`, `OWNER_USER_ID` to the owner ID and `APP_ORIGIN` to the trusted
   origin. Configure these values separately in Vercel before deploying.
5. Run `npm ci`, `npm test`, `npm run lint` and `npm run dev`. Use
   `npm run build` to verify a production build.

## Sign in

Sign in on the home page to view the dashboard. The server verifies the account
and checks its confirmed email and owner ID before allowing changes. Missing
owner configuration disables writes. Use Settings to change your password or
sign out. Password changes request sign-out on other devices. Previously issued
access tokens can remain valid until expiry.

## 5. Test it in a browser

Visit your Vercel URL, log in, and confirm the home page shows your dstreak
table. Then visit `/morning`. If you're logged in, tap the check-in
button — confirm the number animates, a soft ding plays, and the button
grays out to "Done for today". Open the same URL in a private/incognito
window (no login) — confirm you can see the streak count but the check-in
button shows 🔒 and asks for your password before it lets you check in.

## 6. Embed in Notion

1. On any Notion page, type `/embed`, press Enter.
2. Paste your dstreak URL, e.g.
   `https://daily-streak-counter-yourname.vercel.app/morning`.
3. Resize the embed block by dragging its edges.
4. Enter your email and password on the locked check-in form. If the embed
   blocks third-party cookies, open the streak directly to sign in.

## 7. Add a second, separate dstreak

No redeploy needed — every path is its own row in the `streaks` table,
created automatically the first time you check in. Just embed a different
path, e.g. `/night`, `/gym`, `/reading`. It'll also show up automatically
in the home page table.

## The home page

The dashboard lists all streaks after sign-in. Individual streak links remain shareable for embeds.

## Descriptions

There are two different description fields:
- **Site description** (Settings on the home page) — one blurb shown once
  under the home page title. Leave it empty to hide it entirely.
- **Per-dstreak description** (Settings gear on each `/streak-name` page,
  next to the time zone selector) — a short line shown as a column in the
  home page table for that specific dstreak.

## Light / dark mode

Settings on the home page (gear icon, logged-in only) has a theme toggle:
System (follows your OS/browser setting, the default), Light, or Dark. Your
choice is saved in a cookie and applies across every dstreak page too.

## 8. (Optional) Add a second layer: hide the deployment URL itself

To restrict access to individual streak links as well, configure a shared URL key.

1. Generate a random secret, e.g. `openssl rand -hex 16`.
2. In Vercel, go to **Settings → Environment Variables** and add:
   - `ACCESS_KEY` = the random string you generated
3. Redeploy (Deployments → ⋯ → Redeploy).
4. From now on, every URL needs `?key=your-secret` appended, e.g.:
   ```
   https://daily-streak-counter-yourname.vercel.app/morning?key=your-secret
   ```
   Without the correct `key`, visitors get a plain "Not authorized" page
   instead of anything else — this check happens before the password login
   even loads.

## Troubleshooting

Check the database connection and deployed environment variables if streaks
are unavailable. For login issues check the verified owner ID and trusted origin.
If embedded cookies are blocked, open the streak directly.
