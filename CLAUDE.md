# Chalooo: project memory

Chalooo is a group trip expense tracker for a group of friends (Tayyab, Taha, Ahmed, Waiz) who travel together and go to cafés. It replaces a manual "who paid what" calculation with an automatic ledger. Its one feature that other apps (Splitwise, Settle Up) lack is a **real shared pool**: friends deposit money up front, spend from it during the trip, and whatever is left is returned automatically when settling.

The owner is Tayyab. He is comfortable with design and Figma but new to coding. He dual-boots Windows and Linux; development sessions run on **Linux (Parrot OS)** with the project at `~/Projects/Chalooo`.

This file was first written at the end of the planning and design phase (done in a claude.ai chat) and has been kept up to date since. All decisions below are settled unless Tayyab changes them; dated notes say when he did.

## Current status (2026-10-19)

- **Phase 1 is complete.** All ten build steps are done; the group used it for real at a hi-tea outing on 2026-10-10.
- **Live:** https://chalooo-app.vercel.app (Vercel Hobby, auto-deploys from `main`). Repo: https://github.com/itstayyabniazi/Chalooo (private).
- **Database:** Supabase project `ablupboecvbhizkqpyvj`; migrations **0001–0006 are applied**. A daily GitHub Actions job keeps it from pausing.
- **Open questions for Tayyab:** which email the Profile "Send feedback" button should use (it opens a blank email); whether the Google sign-in app was switched from Testing to **In production** (publishing steps were given on 2026-10-1x); whether to build an Android APK (PWABuilder/Trusted Web Activity recommended over Capacitor).

---

## How to work with Tayyab

- Explain what you are about to do in plain language before doing it, and why. Keep explanations short.
- Build in small steps and run the app after each step so he can see progress in the browser.
- **Never sign up for, enable, or upgrade a paid service without asking.** Everything in Phase 1 fits free tiers.
- When he needs to do something himself (create an account, copy a key, click a setting), give numbered steps with exact button names.
- Secrets (Supabase keys, Google OAuth client secret) go in `.env.local`, never in committed code. Make sure `.env.local` is in `.gitignore`.
- When a screen is finished, tell him which design file it matches so he can compare.
- **Commit and push after every step.** On 2026-09-30 the old copy on the shared NTFS drive became unreadable and GitHub was the only good copy. Commits must use the author email `145628010+itstayyabniazi@users.noreply.github.com`, or Vercel blocks the deploy.
- Node comes from nvm; non-interactive shells need `export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH"`.

---

## Tech stack (decided)

| Layer | Choice |
|---|---|
| App | React + Vite + TypeScript |
| Styling | Tailwind CSS, configured from `design/tokens.json` |
| Animation | Framer Motion |
| Routing | React Router |
| Backend | Supabase (Postgres, Auth, Realtime), free plan |
| Offline | vite-plugin-pwa (installable + offline shell) and Dexie (IndexedDB) for a local queue of unsynced entries |
| Tests | Vitest, especially for all money math |
| Hosting | Vercel, free Hobby plan (personal, non-commercial use) |
| Icons | Phosphor Icons, Light weight |
| Font | Geist (Google Fonts), fallback SF Pro Text, system-ui |

It is a **PWA** (installable web app), not a Play Store app. No Android Studio. A native wrapper (Capacitor) is a possible later phase, not now.

**Supabase free-plan note:** projects pause after 7 days without activity. A GitHub Actions workflow writes a heartbeat (`keep_alive()`) every day to keep it awake; a read-only ping every 3 days turned out not to be enough.

---

## Money rules (non-negotiable)

1. **Store all amounts as integers in paisa** (1 rupee = 100 paisa). Never use floating point for money.
2. **Balances are never stored.** They are always computed from the ledger entries.
3. **The balances of all members, including the pool, must always sum to exactly 0.** Write a test that asserts this for every trip.
4. **Equal splits:** divide in paisa; give the leftover paisa one each to members in a stable order (the order they appear in the split). Example: Rs 1,000 three ways = 333.34 + 333.33 + 333.33.
5. **Display format:** `Rs 3,270` or `Rs 817.50` (decimals only when there are paisa). Thousands separators. Use a real minus sign `−` (U+2212), not a hyphen. Never show "PKR" in the UI.
6. Money direction is always shown with **a sign and a word**, never color alone: `+ Rs 7,542.50 gets back`, `− Rs 797.50 owes`.

---

## Accounting model

Every trip with the pool enabled has a hidden internal member, the **pool** (id `pool`). The UI never lists it as a person, but the math treats it like any member. This is what makes leftover pool money settle correctly.

### Entry types

| Type | What it means | Effect on balances |
|---|---|---|
| `expense` | A person paid for something with their own money | Payer +amount. Each person in the split −their share. |
| `deposit` | A person put money into the pool | Depositor +amount. Pool −amount. |
| `pool_spend` | Money spent from the pool | Pool +amount. Each person in the split −their share. `spent_by` records who physically paid, for display only. |
| `handover` | Pool cash physically moved from one person to another | **No effect on balances.** Only changes who is "holding the cash". |
| `payment` | A settlement payment between two members, or between a member and the pool (in either direction) | Payer +amount, receiver −amount, but only once the receiver confirms it (see Payment statuses). |

### Derived numbers

- **Paid** (shown in tables) = the member's deposits + expenses they paid personally.
- **Share** = the sum of that member's shares across all expenses and pool spends.
- **Balance** = paid − share (+ confirmed payments sent − confirmed payments received).
- **Pool collected** = sum of deposits. **Pool spent** = sum of pool spends. **Pool left** = collected − spent.
- **Pool holder** = the `to` of the latest handover, or the trip creator if there has been none.
- If pool spending ever exceeds deposits, show "Pool is short by Rs X". Never show a negative pool balance on the pool card.

### Split modes

- `equal`: among the selected members (default: everyone).
- `exact`: explicit amounts per member. Must add up to the total, or the save button explains the difference.
- `shares`: weights (for example, someone counts as 2). Convert to paisa with the same leftover rule as equal splits.

### Settlement: pay back whoever paid (decided by Tayyab on 2026-10-10)

Every trip settles one way; there is no setting. This replaced the original minimum-payments plan after a real outing, where the group expected each person to pay back the friends who actually covered them.

1. For each **expense**, every person in the split owes the payer their share.
2. The **pool** counts as one more party: each **deposit** means the pool owes the depositor; each **pool spend** means everyone in the split owes the pool their share. So whoever put in more than they used gets **Pool cash → them**, and whoever used more than they put in pays **them → Pool cash**.
3. Each pair is **netted**: two people who covered each other only swap the difference (Ammar paid Rs 385.34 of cab fare for Tayyab, Tayyab paid Rs 366.66 for Ammar, so Tayyab pays Ammar Rs 18.68).
4. Confirmed (`received`) payments count as paid, and only what is still owed is shown.
5. **Loops are cancelled**: if money would go A → B → C → A, the smallest amount is removed from the loop. This keeps trips settled under the old plan from showing pointless payments, and never changes anyone's total.

Pool cash is handed over, and money paid into the pool is collected, by the **pool holder**, who also marks money paid into the pool as received. When the holder's own money is with the pool, the row shows **Mark as done** instead of Pay now. Code: `settleDirect` in `src/lib/money/settle.ts`, `payerActor`/`receiverActor` in `src/data/settleRows.ts`. Migration `0005_pay_back_whoever_paid.sql` removed the `settle_mode` column that `0004` added and lets payments go into the pool. The Mandarin hi-tea outing is a test in `src/lib/money/settle.test.ts`.

`design/sample-trip.json` contains the full Swat Trip used in every design screen, with the **expected** balances (still asserted exactly). Its `settlement_payments` list, and the Settle up design screens (04, 18–21), show the old minimum-payments plan; the app now shows the Swat Trip as 9 payments. Match those screens for layout, not for which payments appear.

### Payment statuses

Settlement payments move through three states:

1. `pending`: the payer sees **Pay now**. Tapping it opens a sheet with the receiver's payment accounts, each with a Copy button, plus the amount with a Copy button.
2. `sent`: the payer tapped **I've sent it**. The receiver gets a notification. The payer's row shows an orange **Waiting** tag with "You said you sent it (time). Waiting for (name) to confirm." The receiver's row shows "(name) says he sent it, (time)".
3. `received`: **only the receiver** can tap **Mark as received**. Their row then shows a green **✓ Received** tag, and the payer's button becomes a greyed-out, disabled **✓ Paid** with "(name) confirmed on (date)".

The receiver can also mark a payment as received directly from `pending` (cash handed over in person). Only `received` payments affect balances.

---

## Database (Supabase / Postgres)

```
profiles          id (= auth user id), display_name, created_at
trips             id, name, currency ('PKR'), pool_enabled, invite_code, invite_role ('editor'|'viewer'),
                  created_by, created_at
members           id, trip_id, name, user_id (nullable: a friend can exist before joining),
                  role ('owner'|'editor'|'viewer'), is_pool (bool), joined_at (nullable), created_at
entries           id, trip_id, type, amount (bigint, paisa), title, category, date,
                  paid_by (member_id, nullable), spent_by (member_id, nullable),
                  from_member, to_member (for handover/payment), note,
                  split (jsonb: the split mode and inputs, so editing reopens the same controls),
                  created_by, created_at, updated_at, deleted_at (soft delete)
entry_splits      entry_id, member_id, share (bigint, paisa)
payments          id, trip_id, from_member, to_member, amount, status ('pending'|'sent'|'received'),
                  sent_at, received_at
payment_accounts  id, user_id, kind ('easypaisa'|'wallet'|'bank'), account_title, number_or_iban,
                  bank_name (nullable; also a wallet's name when known, e.g. 'JazzCash'), is_primary
activity_log      id, trip_id, entry_id, actor_user_id, action, before (jsonb), after (jsonb), created_at
keep_alive        id (always 1), pinged_at, pings — the daily heartbeat; no one reads or writes it directly
```

Migrations (each tested in PGlite by `supabase/schema.test.ts`, then pasted into the SQL Editor by Tayyab):

| File | What it does |
|---|---|
| `0001_initial_schema.sql` | Tables, Row Level Security, helpers, and the RPCs for trips, joining, entries and payments |
| `0002_realtime_and_fixes.sql` | Realtime publication; stable member order; `save_entry` keeps the phone's time |
| `0003_owner_tools.sql` | Replaces the owner's direct table writes with `add_member`, `set_member_role`, `set_invite_role` |
| `0004_settle_mode.sql` | Added a per-trip settle choice (removed again by 0005) |
| `0005_pay_back_whoever_paid.sql` | Drops `settle_mode`; payments may go **into** the pool, received by the pool holder |
| `0006_keep_alive.sql` | `keep_alive()` heartbeat, the only function anonymous callers can run |


- Use a client-generated UUID for every entry, so entries created offline sync without duplicates.
- **Row Level Security on every table.** A user can read and write a trip's data only if they have a `members` row for that trip with their `user_id`. Viewers can read but not write. Only the owner can change members, reset the invite link, or delete the trip.
- `payment_accounts` are visible to a trip member only when a pending or sent payment exists from them to the account owner (for a payment into the pool, to the pool holder).
- Payment account types (changed by Tayyab on 2026-09-29): **Easypaisa**, **Other wallet** (wallet name + account title + mobile number; the wallet name is stored in `bank_name`) and **Bank** (bank name + account number of at least 13 digits, no IBAN).
- Joining a trip goes through server-side functions (`join_preview`, `claim_member`, `join_as_new`) that validate the invite code, because the joining user is not a member yet and RLS would block them. Nobody, not even the owner, writes `members` or `trips` directly; everything goes through RPCs (deleting a trip is the one direct write, owner only).
- Every edit and delete writes an `activity_log` row. The expense details screen shows this history ("Taha changed the amount from Rs 3,200 to Rs 3,270").

---

## Login, invites and roles

- **Sign in with Google** through Supabase Auth. Tayyab needs to set up a Google Cloud OAuth client once; walk him through it when you reach that step.
- Creating a trip generates a long random `invite_code`. The link looks like `/join/<code>`.
- The link is shared through the phone's **general share menu** (Web Share API), not a WhatsApp-specific button. The same applies to "Share summary" on Settle up.
- Opening the link: if not signed in, sign in, then return to the same join page. Show the trip name and the **unclaimed** member names; the person taps their own name to claim it. "I'm not on this list" adds a new member.
- A claimed name is locked. The owner can reset a wrong claim. The owner can **reset the invite link**, which instantly invalidates the old one.
- Roles: **owner** (manage members, reset link, delete trip), **editor** (add and edit entries, the default for joiners), **viewer** (read only).
- Friends who never join still appear in the ledger; others add entries for them.
- If Google sign-in fails inside an in-app browser (Instagram and similar), show an "Open in Chrome" prompt.
- **Google OAuth status:** Google Cloud project `Chalooo`. Set up 2026-09-29 in **Testing** mode (only Audience → Test users can sign in, max 100). At Step 9 the live URL was added to the OAuth client's JavaScript origins and to Supabase → Authentication → URL Configuration (Site URL `https://chalooo-app.vercel.app`, redirects `https://chalooo-app.vercel.app/**` and `http://localhost:5173/**`). To open sign-in to anyone, Tayyab was given steps to fill in Branding (home page, `/privacy` as the privacy policy, authorized domains `chalooo-app.vercel.app` and `ablupboecvbhizkqpyvj.supabase.co`, **no logo**) and click Audience → **Publish app**; ask him whether it now says In production. Only `openid`, `email` and `profile` are used, so no Google review should be needed. **Never upload a logo**: it forces verification.
- Supabase keys: the URL and **publishable** key live in `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). Never use or ask for the secret key in the app.
- The database is defined in `supabase/migrations/`. Tayyab runs new migrations by pasting them into the Supabase SQL Editor. `supabase/schema.test.ts` runs them in PGlite first.

---

## Offline and sync

- Swat has patchy signal, so adding entries must work offline.
- New entries are written to Dexie (IndexedDB) first and shown immediately with an orange **Waiting to sync** tag and a banner: "You're offline. N new entries are saved on your phone."
- When the connection returns, upload the queue in order. On success, remove the tag.
- Balances shown while offline include unsynced entries, with the note "Includes N unsynced entries".
- Show "Last synced (time)".
- Conflicts: the ledger is append-only, so two people adding entries never clash. Editing the same entry: last write wins, and both edits appear in the activity log.
- Use Supabase Realtime so other members see new entries within about a second.

---

## Design

The design is finished and approved. Match it closely.

- `design/tokens.json`: all design tokens. Build the Tailwind theme from it (colors as CSS variables so a dark theme can be added later, plus spacing, radius, shadows and type sizes).
- `design/screens/`: 21 screens as standalone HTML files. Open them in a browser to see each one. They are **visual references**, not code to copy: rebuild them as proper React components with Tailwind. Minor text wrapping in the references comes from font fallback; use Geist.
- Live versions (Tayyab can open these; you cannot):
  - Design system: https://claude.ai/artifact/6TwNhZxedLEhPgCoUvMieC
  - Screens canvas (clickable prototype): https://claude.ai/artifact/RTE5qGWwg2aZHSfoEWbzTF
  - Figma file with variables, text styles and components: https://www.figma.com/design/fRdtOqaJEm1KcDjDIkHlhF (Tayyab's Figma is on the free Starter plan: only a few MCP calls per month remain, so don't read from Figma unless he asks)

### Design rules

- Linear-style quiet, precise interface; the numbers are the loudest thing on screen. The **pool card** (purple-to-plum gradient, double-bezel shell) is the one bold element, used once at the top of the trip dashboard.
- `accent` (#5250d8) is the only brand color and means "you can act here". It never signals money direction.
- Money direction: `positive` teal = gets back, `negative` orange = owes. Always with a sign and a word.
- One primary button per screen. Buttons are pills, 48px tall. Destructive actions (Delete, Sign out, Reset link) use orange text on a secondary button, never the accent.
- All amounts use **tabular figures** (`font-variant-numeric: tabular-nums`). Thin weight (300) only at 28px and above.
- Touch targets at least 44px. Visible 2px focus ring on everything interactive.
- One easing everywhere: `cubic-bezier(0.32, 0.72, 0, 1)`. Press = scale 0.98 in 160ms; sheets rise in 280ms. Respect `prefers-reduced-motion`.
- Copy: sentence case, friendly ("Ahmed is holding the cash"), no exclamation marks, no emoji in the UI. The one exception: the profile footer reads "Made with" followed by a small red heart icon, with the app version under it.
- Light theme first. Dark theme values already exist in `tokens.json`; add dark mode after Phase 1.

### Screen map

| # | File | Route | What it is |
|---|---|---|---|
| 01 | 01-trips.html | `/` | Your trips (home). Avatar opens Profile |
| 02 | 02-main.html | `/trip/:id` | Trip dashboard: pool card, balances, recent entries |
| 03 | 03-add-entry.html | sheet | New entry: Expense tab |
| 14 | 14-add-deposit.html | sheet | New entry: Deposit tab |
| 15 | 15-add-from-pool.html | sheet | New entry: From pool tab |
| 04 | 04-settle.html | `/trip/:id/settle` | Settle up, receiver's view (Mark as received) |
| 18 | 18-settle-payer.html | same route | Settle up, payer's view (Pay now) |
| 19 | 19-pay-sheet.html | sheet | Pay now: receiver's accounts, Not yet / I've sent it |
| 20 | 20-settle-waiting.html | same route | Payer after "I've sent it" (Waiting) |
| 21 | 21-settle-paid.html | same route | Payer after receiver confirmed (Paid, disabled) |
| 05 | 05-join.html | `/join/:code` | Join a trip: pick your name |
| 06 | 06-pool.html | `/trip/:id/pool` | Pool details: deposits, spends, cash holder history |
| 07 | 07-activity.html | `/trip/:id/activity` | Full ledger by day, with filters |
| 08 | 08-expense.html | `/trip/:id/entry/:entryId` | Entry details, split, edit history |
| 09 | 09-create-trip.html | `/new` | Create a trip, pool on/off |
| 10 | 10-empty-trip.html | `/trip/:id` | Dashboard with no entries yet |
| 11 | 11-offline.html | `/trip/:id` | Dashboard while offline |
| 12 | 12-invite-sheet.html | sheet | Invite link, copy/share, roles, who joined, reset link |
| 13 | 13-profile.html | `/profile` | Profile, preferences, sign out, version |
| 16 | 16-payment-details.html | `/profile/payments` | Saved payment accounts with delete |
| 17 | 17-add-account.html | sheet | Add payment account |

Settle up is one route; which view appears depends on whether the signed-in user is paying, receiving, or neither for each payment row.

---

## Project structure

```
CLAUDE.md, README.md        This file; the public overview with screenshots
design/                     Approved design: tokens.json, 21 reference screens, sample-trip.json, logo/
docs/                       README banner and screenshots (made by scripts/)
scripts/
  build-tokens.mjs          design/tokens.json → src/styles/tokens.css (runs before dev and build)
  screenshots.mjs           README screenshots from the sample-data app on port 5174
  banner.mjs, app-icons.mjs README banner; installed-app icons in public/icons/
public/                     favicon.svg, icons/ (installed app)
supabase/
  migrations/               0001–0006, see the table above
  testDb.ts                 PGlite with a stand-in for Supabase auth
  schema.test.ts            Security rules and RPCs, acting as owner, editor, viewer, stranger, anonymous
  remote-mapping.test.ts    The Swat Trip through the real database and back
src/
  lib/money/                paisa.ts, split.ts, ledger.ts (balances, pool), settle.ts (settleDirect) + tests
  lib/                      dates, categories, entry wording, edit history, accounts, invite codes
  data/
    storeContext.ts         The Store interface every screen uses
    store.tsx               Picks Supabase (signed in) or sample data (no keys)
    localStore.tsx, seed.ts Sample data in the browser (?as=name, ?reset=1)
    remoteStore.tsx         Supabase, Realtime, offline outbox
    remote/                 api.ts (every Supabase call), mapping.ts (rows ↔ app data)
    offline/                outbox.ts (queue + replay), db.ts (Dexie), useOnline.ts
    tripView.ts             Everything a screen needs about one trip
    settleRows.ts           Settle up rows, payer/receiver actors
    ops.ts, invites.ts      Pure data changes; invite rules for sample mode
  auth/                     Google sign-in, sign-in gate, return-to-page, in-app browser prompt
  components/               Button, Chip, Avatar, PoolCard, Sheet, rows, tags, OfflineBanner…
  screens/                  Home, TripDashboard, entry/, settle/, pool/, activity/, invite/, profile/, trip/
.github/workflows/          keep-supabase-awake.yml (daily heartbeat)
vercel.json, vite.config.ts Hosting rules; Vite + Tailwind + PWA
```

## Phase 1 build order

Work through these in order. Stop after each step, run the app, and let Tayyab check it.

1. **Project setup:** Vite + React + TypeScript, Tailwind from `tokens.json`, Geist font, Git repo, push to GitHub.
2. **Money core (no UI):** paisa helpers, formatting, split calculations, balances, pool numbers, settlement algorithm. Tests against `design/sample-trip.json`, including the sum-to-zero test. Everything else depends on this being right.
3. **UI building blocks:** Button, Chip, Avatar, BalanceRow, EntryRow, PoolCard, bottom Sheet, segmented control, amount display.
4. **Screens with local sample data** (no backend yet): home, dashboard, add entry (all three tabs), settle up (all views), pool, activity, entry details, create trip, profile, payment details.
5. **Supabase:** create the project (walk Tayyab through it), tables, RLS policies, Google sign-in.
6. **Connect screens to Supabase:** real trips, members, entries, payments, payment accounts, Realtime updates.
7. **Invites:** invite link, join flow, name claiming, roles, reset link. (Done 2026-09-30: joining runs through server functions; migration `0003_owner_tools.sql` replaces the owner's direct table writes with `add_member`, `set_member_role` and `set_invite_role`. The owner manages people and deletes the trip from the Invite sheet. The page someone signs in from is remembered, so invite links survive the Google round trip.)
8. **Offline:** PWA install, Dexie queue, Waiting to sync states, sync on reconnect. (Done 2026-09-30: `src/data/offline/`. Entry saves, deletes and payment taps go to a Dexie outbox and upload in order; the screen shows server data with the outbox replayed on top. The last server data is cached in Dexie so the app opens offline. Icons come from `scripts/app-icons.mjs`. The dashboard keeps the pool card and balances while offline instead of design 11's reduced layout. Service workers only run in the production build, not `npm run dev`.)
9. **Deploy:** Vercel, environment variables, Supabase keep-alive workflow. (Done 2026-09-30: live at **https://chalooo-app.vercel.app** — Vercel team `tn-oor`, project `chalooo`, Hobby plan, auto-deploys on every push to `main`. `chalooo.vercel.app` belongs to someone else. Vercel Hobby blocks commits it can't link to Tayyab's GitHub account, so this repo commits as `145628010+itstayyabniazi@users.noreply.github.com`. The keep-alive workflow `.github/workflows/keep-supabase-awake.yml` uses repo secrets `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. On 2026-10-19 Supabase warned of inactivity even though the read-only ping ran every 3 days, so it now runs daily and calls `keep_alive()` (migration `0006_keep_alive.sql`), which writes a heartbeat row; it's the only function anonymous callers can run.)
10. **Test with the real group** on a café outing before the next trip. (Done 2026-10-10: eight friends signed in, joined and split a hi-tea outing. Their feedback replaced minimum payments with "pay back whoever paid"; see Settlement.)

## Not in Phase 1

Dark mode, receipt photos, push notifications, multi-currency, recurring expenses, itemized bills, stats and charts, CSV export, Play Store app. Keep the code structured so they can be added later.
