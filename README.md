<div align="center">

<img src="design/logo/chalooo-logo-192.png" alt="Chalooo logo" width="96" height="96" />

# Chalooo

**Group trip expenses, with a shared pool that settles itself.**

Track who paid what, spend from a common kitty, and pay back exactly the friends who covered you,
even with patchy signal in the mountains.

<br />

![React](https://img.shields.io/badge/React-19-5250d8?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-5250d8?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-5250d8?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-5250d8?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-5250d8?logo=supabase&logoColor=white)
![Tests](https://img.shields.io/badge/tests-196%20passing-08766f)
![PWA](https://img.shields.io/badge/PWA-works%20offline-5250d8)
![Vercel](https://img.shields.io/badge/live-Vercel-5250d8?logo=vercel&logoColor=white)

<br />

### [Open Chalooo → chalooo-app.vercel.app](https://chalooo-app.vercel.app)

<sub>Sign-in is invite-only while the group tests it. To look around without an account, run it locally on sample data (see <a href="#getting-started">Getting started</a>).</sub>

<br />

<img src="docs/banner.png" alt="Chalooo: add an expense, the trip dashboard with the pool card, and paying a friend" width="100%" />

</div>

---

## Contents

- [Why Chalooo](#why-chalooo)
- [The problem](#the-problem)
- [How the shared pool works](#how-the-shared-pool-works)
- [Use cases](#use-cases)
- [Features](#features)
- [Install it on your phone](#install-it-on-your-phone)
- [Screenshots](#screenshots)
- [Under the hood](#under-the-hood)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Deploying](#deploying)
- [Project structure](#project-structure)
- [Roadmap](#roadmap)

---

## Why Chalooo

*"Chalo"* means *"let's go"* in Urdu. It's what a group of friends says right before a road trip to Swat, a weekend in Murree, or another Friday at the café.

Chalooo started with four friends (Tayyab, Taha, Ahmed and Waiz) who travel together and were tired of reconstructing "who paid what" from WhatsApp messages at the end of every trip. It replaces that manual calculation with an automatic, shared ledger that everyone can see and trust.

## The problem

Splitting costs on a group trip sounds simple until you actually do it:

- **Money moves in two ways at once.** Everyone chips into a shared kitty up front, and then people *also* pay for things out of their own pockets along the way.
- **Nobody knows where the kitty stands.** How much is left? Who is holding the cash right now? Did the petrol come out of the pool or out of Tayyab's wallet?
- **Settling up is a spreadsheet exercise.** At the end, someone has to work out who owes whom, and the leftover kitty cash has to go back to the right people.
- **Payments get lost.** "I sent it" / "I never got it". There is no shared record of who has actually paid back.
- **Mountains have no signal.** Expenses happen exactly where the connection drops.

Apps like Splitwise and Settle Up handle personal expenses well, but they have **no real shared pool**. You end up faking one with a pretend person, and the leftover cash never settles cleanly.

**Chalooo treats the pool as a first-class part of the trip.** Deposits go in, spends come out, the cash holder is always known, and whatever is left is returned automatically as part of settling up.

## How the shared pool works

Behind the scenes, the pool is a hidden member of the trip. The math treats it like anyone else, which is exactly what makes leftover cash settle correctly.

Here is the **Swat Trip**, the sample used in every design screen:

| | Tayyab | Taha | Ahmed | Waiz | Pool |
|---|---:|---:|---:|---:|---:|
| Put into the pool | 10,000 | 10,000 | 10,000 | 14,000 | |
| Paid personally | 21,170 | | | 1,200 | |
| **Paid** | **31,170** | **10,000** | **10,000** | **15,200** | |
| Their share of everything | 16,617.50 | 16,617.50 | 13,667.50 | 13,667.50 | |
| **Balance** | **+ 14,552.50** | **− 6,617.50** | **− 3,667.50** | **+ 1,532.50** | **− 5,800** |

The pool collected Rs 44,000 and spent Rs 38,200, so **Rs 5,800 is left**, and Ahmed is holding it. Every trip's balances always add up to exactly zero.

To settle, **everyone pays back whoever paid for them**, and the pool counts as one more party:

| Payment | Amount | Why |
|---|---:|---|
| Taha → Tayyab | Rs 6,767.50 | Taha's share of what Tayyab paid personally (Rs 21,170) |
| Ahmed → Tayyab | Rs 3,817.50 | Ahmed's share of the same |
| Waiz → Tayyab | Rs 3,517.50 | Waiz's share of the same, minus the Rs 300 Tayyab owes him for snacks |
| Taha → Waiz | Rs 300 | Waiz paid Rs 1,200 for snacks, four ways |
| Ahmed → Waiz | Rs 300 | the same |
| Pool cash → Waiz | Rs 4,450 | Waiz put Rs 14,000 in and used Rs 9,550 of it |
| Pool cash → Tayyab, Taha, Ahmed | Rs 450 each | each put Rs 10,000 in and used Rs 9,550 |

Ahmed is holding the pool cash, so he hands those last ones over. If two friends paid for each other, only the difference changes hands, and money never goes round in a circle.

#### A real example: hi tea for eight

On a real outing, Ammar paid the cab there (Rs 1,156, three ways), Shahid paid the hi-tea bill (Rs 25,910, eight ways), and Tayyab paid the cab back (Rs 1,100, three ways). Chalooo's plan:

- Everyone except Shahid pays **Shahid Rs 3,238.75** for the hi tea.
- Ummer pays **Ammar Rs 385.33** and **Tayyab Rs 366.67** for the two cabs.
- Tayyab pays **Ammar Rs 18.68**: Ammar covered Rs 385.34 of his cab, he covered Rs 366.66 of Ammar's, so only the difference moves.


## Use cases

- **Road trips and tours.** Collect everyone's share up front, pay for the hotel, fuel and jeeps from the pool, and let people cover their own snacks.
- **Weekend getaways.** A quick trip with no pool at all: just personal expenses split equally or by exact amounts.
- **Regular café meetups.** A long-running "Café Fridays" group where the balance carries over week to week.
- **Uneven splits.** Someone skipped dinner, someone brought a partner who counts double, or two people shared the peaches. Split equally, by exact amounts, or by shares.
- **Friends without the app.** Add expenses for people who never install it. They can claim their name later with an invite link and see everything recorded for them.

## Features

### The shared pool
- **Deposits, spends and handovers.** Record money going in, money spent from the kitty, and cash passed from one person to another.
- **Always know the cash.** The pool card shows what's left, collected versus spent, and *who is holding the cash* right now.
- **Short-pool warning.** If spending ever exceeds deposits, it says "Pool is short by Rs X" instead of showing a negative balance.
- **Automatic return.** Whatever each person didn't use comes back as a normal settle-up payment: "Pool cash → Waiz, Ahmed hands over the pool cash".

### Expenses and splits
- **Three split modes.** Equally, by exact amounts, or by shares (someone counts as 2).
- **Fair to the paisa.** Leftover paisa go one each in a stable order, so Rs 1,000 three ways is 333.34 + 333.33 + 333.33.
- **Live summary as you type.** "Rs 817.50 each. You lent Rs 2,452.50"
- **Helpful save button.** It always says what's missing: "Enter an amount", "Rs 600 left to assign".
- **Smart categories.** Food, Stay, Transport, Petrol, Shopping and Snacks are guessed from the title ("Jeep to Mahodand" becomes Transport) and can be changed.

### Settling up
- **Pay back whoever paid for you.** Each person pays the friends who actually covered them. If two people paid for each other, only the difference changes hands.
- **Settle with the pool.** Put in more than you used and the pool cash comes back to you; used more than you put in and you pay it into the pool cash. The person holding the cash hands it over or collects it.
- **No circles.** If money would only go round in a loop, it's skipped, so a trip already partly settled never shows pointless payments.
- **Pay now.** Shows the receiver's Easypaisa, mobile wallet and bank details, each with a Copy button, plus the exact amount to copy.
- **Two-sided confirmation.** The payer taps *I've sent it*, and only the receiver can tap *Mark as received*. Only confirmed payments change balances, so there are no more "I sent it" disputes.
- **Share summary.** Send the whole plan to the group through the phone's share menu.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Pending: Payer opens Pay now
    Pending --> Sent: Payer taps "I've sent it"
    Sent --> Received: Receiver taps "Mark as received"
    Pending --> Received: Cash handed over in person
    Received --> [*]
```

### Friends and invites
- **One link per trip.** Share it through WhatsApp or any app. It's long, random and impossible to guess.
- **Claim your name.** Friends tap their own name and instantly see everything already recorded for them. A claimed name is locked.
- **Roles.** Owner (manages people and the link), Editor (adds entries) and Viewer (read only).
- **Owner controls.** Add a friend to an existing trip, make someone an editor or a viewer, reset a wrongly claimed name, reset the link so the old one stops working immediately, or delete the trip.
- **Links survive sign-in.** Open an invite while signed out, sign in with Google, and you land straight back on the join page.

### Trust and history
- **Every change is recorded.** "Taha changed the amount, Rs 3,200 to Rs 3,270".
- **Soft delete.** A deleted entry leaves everyone's balances, but the history keeps a record of it.
- **Live updates.** When Taha adds an expense, it appears on everyone's phone within about a second.

### Works offline
- **No signal, no problem.** Add, edit and delete entries, or mark payments, with no connection. Each waits on the phone with a *Waiting to sync* tag.
- **Honest numbers.** Balances already include unsynced entries, and say so: "Includes 2 unsynced entries". The dashboard shows when it last synced.
- **Syncs by itself.** When signal returns, changes upload in the order they were made. If the server refuses one (say, you were made a viewer meanwhile), it tells you instead of retrying forever.
- **Opens in the mountains.** The app and your latest trips are kept on the phone, so it opens with no signal at all.

### Designed for phones
- **Quiet, precise interface** in the style of Linear, where the numbers are the loudest thing on screen.
- **Money is never colour alone.** It always has a sign and a word: `+ Rs 7,542.50 gets back`, `− Rs 797.50 owes`.
- **Accessible.** 44 px touch targets, visible focus rings, full keyboard support, and respect for *reduce motion*.
- **Google sign-in**, with an "Open in Chrome" prompt when a link is opened inside Instagram or a similar in-app browser.
- **Installable.** Add it to the home screen and it opens full screen, like a regular app, with its own icon.

## Install it on your phone

Chalooo is a web app you can install. No Play Store needed.

- **Android (Chrome):** open [chalooo-app.vercel.app](https://chalooo-app.vercel.app), tap **⋮** → **Add to Home screen** (or **Install app**).
- **iPhone (Safari):** open the link, tap **Share** → **Add to Home Screen**.

It updates itself whenever a new version is published.

## Screenshots

All screenshots use the built-in sample data (the Swat Trip).

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-home.png" width="240" alt="Your trips" /><br /><sub><b>Your trips</b><br />Active trip, other groups, balances</sub></td>
    <td align="center"><img src="docs/screenshots/02-dashboard.png" width="240" alt="Trip dashboard" /><br /><sub><b>Trip dashboard</b><br />Pool card and everyone's balance</sub></td>
    <td align="center"><img src="docs/screenshots/03-add-expense.png" width="240" alt="New expense" /><br /><sub><b>New entry</b><br />Expense, deposit or from the pool</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/04-settle-up.png" width="240" alt="Settle up" /><br /><sub><b>Settle up</b><br />Fewest payments, including the pool</sub></td>
    <td align="center"><img src="docs/screenshots/05-pay-now.png" width="240" alt="Pay now" /><br /><sub><b>Pay now</b><br />Accounts and amount, one tap to copy</sub></td>
    <td align="center"><img src="docs/screenshots/06-pool.png" width="240" alt="Pool details" /><br /><sub><b>Pool details</b><br />Deposits, spends and who held the cash</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/07-activity.png" width="240" alt="Activity" /><br /><sub><b>Activity</b><br />The full ledger by day, with filters</sub></td>
    <td align="center"><img src="docs/screenshots/08-entry-details.png" width="240" alt="Entry details" /><br /><sub><b>Entry details</b><br />The split and the edit history</sub></td>
    <td align="center"><img src="docs/screenshots/09-invite.png" width="240" alt="Invite friends" /><br /><sub><b>Invite friends</b><br />One link, roles, who has joined</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/10-join.png" width="240" alt="Join a trip" /><br /><sub><b>Join a trip</b><br />Pick your name from the list</sub></td>
    <td align="center"><img src="docs/screenshots/11-profile.png" width="240" alt="Profile" /><br /><sub><b>Profile</b><br />Balances across trips, preferences</sub></td>
    <td align="center"><img src="docs/screenshots/12-new-trip.png" width="240" alt="New trip" /><br /><sub><b>New trip</b><br />Who's coming, pool on or off</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/13-manage-member.png" width="240" alt="Manage a friend" /><br /><sub><b>Owner tools</b><br />Change a role or reset a name</sub></td>
    <td align="center"><img src="docs/screenshots/14-offline.png" width="240" alt="Offline" /><br /><sub><b>Offline</b><br />Entries saved on the phone</sub></td>
    <td align="center"><img src="docs/screenshots/15-waiting-to-sync.png" width="240" alt="Waiting to sync" /><br /><sub><b>Waiting to sync</b><br />Uploads by itself when signal returns</sub></td>
  </tr>
</table>

## Under the hood

### Money you can trust
- **Integers only.** Every amount is stored as whole **paisa** (1 rupee = 100 paisa). Floating-point money is never used.
- **Balances are never stored.** They are always computed from the ledger, so they can't drift out of sync.
- **Always zero.** A test asserts that the balances of every trip, including the pool, sum to exactly 0, across 500 randomly generated trips as well as the real ones.
- **Checked against the design.** The Swat Trip in [`design/sample-trip.json`](design/sample-trip.json) holds the expected balances and payments, and the tests assert the app matches them to the paisa, both in memory and through the real database.

### Privacy by design
- **Row Level Security on every table.** You can only read a trip if you have a member row in it, and viewers can read but never write.
- **Server-side rules.** Creating trips, joining with a code, managing people, saving entries (split shares must add up), and moving payments between statuses all go through Postgres functions that check who is asking. Nobody, not even the owner, can edit members or trips directly.
- **Payment accounts stay private.** Someone else can see your accounts only while they have an open payment to you.
- **Tested for real.** 24 database tests run the actual SQL migrations in an in-process Postgres (PGlite), acting as the owner, an editor, a viewer, a stranger and an anonymous visitor.

### Offline sync
- **An outbox on the phone.** Saves, edits, deletes and payment taps go into a queue in IndexedDB (via Dexie) and upload in order. What you see is the last server data with the queue replayed on top, using the same pure functions as everywhere else.
- **Retry or give up, correctly.** A lost connection waits and retries; a refusal from the server (a rule was broken) is dropped with a message.
- **Opens with no signal.** A service worker keeps the app itself on the phone, and the last synced data is cached in IndexedDB.
- **No duplicates on sync.** Entries get their id on the phone (UUID), so an entry made offline syncs exactly once.
- **Offline times kept.** An entry keeps the time it was added on the phone, even if it reaches the server hours later.
- **No clashes.** The ledger is append-only, so two people adding entries never clash.

## Tech stack

| Layer | Choice |
|---|---|
| App | React 19 + Vite + TypeScript (strict) |
| Styling | Tailwind CSS 4, themed from [`design/tokens.json`](design/tokens.json) (colours as CSS variables, dark theme ready) |
| Animation | Framer Motion, with one easing everywhere: `cubic-bezier(0.32, 0.72, 0, 1)` |
| Routing | React Router |
| Backend | Supabase: Postgres, Auth (Google) and Realtime |
| Offline | vite-plugin-pwa (installable, service worker) and Dexie (IndexedDB outbox and cache) |
| Tests | Vitest, plus PGlite for real-Postgres database tests |
| Icons and type | Phosphor Icons (Light) and Geist |
| Hosting | Vercel (Hobby), deployed on every push to `main` |
| Keep-alive | A daily GitHub Actions job writes a heartbeat to the database, so the free Supabase project never pauses |

## Getting started

**Requirements:** Node.js 20.19 or newer.

```bash
git clone https://github.com/itstayyabniazi/Chalooo.git
cd Chalooo
npm install
npm run dev
```

Open http://localhost:5173. **Without any setup, the app runs on sample data** (the Swat Trip, Café Fridays and Murree weekend), stored in your browser.

Developer shortcuts in sample mode:

| Add to any address | What it does |
|---|---|
| `?as=taha` | See the app as Taha. Any new name becomes a new person, which is handy for testing invites. |
| `?reset=1` | Go back to the original sample data. |

### Connecting Supabase

1. Create a Supabase project, then run the files in [`supabase/migrations/`](supabase/migrations) in order in the **SQL Editor**.
2. Copy `.env.example` to `.env.local` and fill in your project URL and **publishable** key. `.env.local` is ignored by Git.
3. Turn on **Google** under *Authentication → Sign In / Providers*, and add `http://localhost:5173/**` to the redirect URLs.
4. The migrations are tested first: `npm test` runs them in an in-process Postgres.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the app with hot reload |
| `npm test` | Run all tests (money math, screens' logic, database) |
| `npm run build` | Type-check and build for production |
| `npm run lint` | Lint with oxlint |
| `npm run build && npm run preview` | Try the production build, including offline mode and install |
| `node scripts/screenshots.mjs` | Refresh the README screenshots (needs the app running in sample mode on port 5174) |
| `node scripts/app-icons.mjs` | Rebuild the installed-app icons from the logo |

## Deploying

Chalooo runs on free plans: Vercel Hobby and Supabase Free.

1. **Vercel:** import the GitHub repo as a new project (it detects Vite from [`vercel.json`](vercel.json)). Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under *Environment Variables*, then deploy.
2. **Supabase:** under *Authentication → URL Configuration*, set the Site URL to your Vercel address and add `https://<your-app>.vercel.app/**` to the redirect URLs.
3. **Google Cloud:** add the same address to the OAuth client's *Authorized JavaScript origins*.
4. **Keep-alive:** add the repository secrets `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The workflow in [`.github/workflows/`](.github/workflows) then runs every day, calling the `keep_alive()` heartbeat from migration 0006, and can be started by hand from the *Actions* tab.

> On Vercel's Hobby plan with a private repo, commits must be authored by the account owner's GitHub identity, or the deployment is blocked.

## Project structure

```
design/                     Approved design: tokens, 21 reference screens, sample trip, logo
docs/                       README banner and screenshots
scripts/                    Token builder, screenshots, banner and app icons
public/                     Favicon and installed-app icons
supabase/
  migrations/               0001–0006: schema, security rules, server functions, keep-alive
  testDb.ts                 In-process Postgres (PGlite) with a stand-in for Supabase auth
  *.test.ts                 Security rules and the sample trip through the real database
src/
  lib/money/                Paisa, splits, ledger and pool, settlement (the core)
  lib/                      Dates, categories, entry wording, edit history, accounts, invite codes
  data/                     The store every screen uses: sample data or Supabase, trip views, settle rows
  data/remote/              Every Supabase call, and row ↔ app data mapping
  data/offline/             Outbox, phone storage (Dexie), online status
  auth/                     Google sign-in, return to the invite after sign-in, in-app browser prompt
  components/               Button, Chip, Avatar, PoolCard, Sheet, rows, tags, offline banner…
  screens/                  Home, dashboard, entries, settle up, pool, activity, invites, profile, new trip
.github/workflows/          Daily Supabase keep-alive
vercel.json                 Hosting rules (every page served by the app)
CLAUDE.md                   Decisions and project notes for Claude Code
```

## Roadmap

- [x] **1. Project setup:** Vite, React, TypeScript, Tailwind from design tokens
- [x] **2. Money core:** paisa, splits, balances, pool and settlement, tested against the sample trip
- [x] **3. UI building blocks**
- [x] **4. Every screen**, on sample data
- [x] **5. Supabase:** database, Row Level Security and Google sign-in
- [x] **6. Real data:** screens connected to Supabase, with live updates
- [x] **7. Invites on the server:** join, claim a name, roles, owner tools, all checked by the database
- [x] **8. Offline:** installable PWA, entries queued on the phone, sync on reconnect
- [x] **9. Deploy:** live at [chalooo-app.vercel.app](https://chalooo-app.vercel.app), plus a keep-alive for the free Supabase plan
- [x] **10. Real-world test:** eight friends used it for a hi-tea outing, which led to "pay back whoever paid"

**Later:** an Android app (APK), dark mode, receipt photos, push notifications, multi-currency, CSV export.

---

<div align="center">
<sub>Made with ♥ for road trips, by <a href="https://github.com/itstayyabniazi">Tayyab Niazi</a> and friends.</sub>
</div>
