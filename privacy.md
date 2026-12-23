---
title: Privacy policy – Paila
---

# Privacy policy

*Effective: 23 December 2026*

Paila ("the app", "we") is a free app for steps, walks and other workouts, water, food calories and weight. It has no sign-up and no login, and it shows no ads. This page explains what the app keeps, where it goes and what you can do about it.

## The short version

- **Your data is stored on your phone.** The app works fully offline.
- **Your health data leaves your phone only if you tap "Sync now", join the leaderboard or use the AI coach.** All three are off until you choose them.
- **Only two other things are sent, and neither contains health data:** crash reports (you can turn them off) and requests for map pictures.
- **No account, no ads, nothing sold.** Your data is never used for advertising.
- **You can export or delete all of it at any time, inside the app.**

## Who we are

Paila is made by Nitesh, an individual developer in Nepal. Nitesh is responsible for (the "controller" of) the data described here.

Contact: **niteshconnect35@gmail.com**. We reply within 30 days.

## What we collect and where it stays

By default, everything below is stored **only on your phone**, in the app's own database.

- **Your player:** a username (made up by the app, such as Striker_10 or Ninja_4821, or one you type), a drawn avatar or a photo you pick, and the units you prefer.
- **Your profile and plan:** sex, birth date (age), height, weight, target weight and date, activity level, and the daily targets worked out from them.
- **Your activity:**
  - steps per day
  - walks, runs, bike rides and hikes recorded with GPS (route, distance, time, steps, estimated calories)
  - timed workouts without GPS: skipping, swimming, gym, yoga, dance, football, plank and wall sit (time and estimated calories)
  - water, food calories and weight you log
  - badges you earn
- **Settings:** reminders, sound and vibration, and the privacy switches below.

Weight, calories, water, steps and workouts are health and fitness data. We treat them with extra care.

## Optional backup (Sync now)

When you tap **Sync now** in Profile:

- The app creates an **anonymous account** for your phone at Supabase, our database provider. It has no email, phone number or password.
- Everything listed above is copied there, including sex, birth date, height, weight, routes and your photo if you use one.
- Data is encrypted in transit (HTTPS). Each account can read and write only its own data. Your photo is kept in a private folder only your account can open.
- Sync runs only when you tap it. It never runs by itself.

**Move to a new phone.** This makes a one-time 10-character code (also shown as a QR code) that works for 15 minutes. It moves your backup to the new phone's anonymous account. Anyone with the code can take your data, so show it only to your own phone. After the move, the old phone stops backing up.

If you never tap Sync and never join the leaderboard, your health data is not uploaded.

## Leaderboard

The leaderboard (Progress → Leaderboard) is **off until you join it**. Joining runs a backup first (as with Sync now), because the totals are worked out from your backed-up data.

**What other players see:** your username, your drawn avatar (never your own photo) and your totals for steps, km walked or hiked, km run and active minutes, for this week, this month and all time.

**What they never see:** your weight, routes, places, times, age, sex, height, food or water. There is no weight-loss board.

The numbers come from your own phone, so they are self-reported.

**Reporting names.** Any player can report a name. A name reported by several players is hidden automatically. Offensive names and names that copy real people or brands are blocked. We may rename or remove a player.

**Leaving.** Leaderboard → Leave the leaderboard removes you from every board at once. Deleting your data or moving to a new phone also removes you.

## AI coach (optional)

The AI coach answers your questions in the **Coach** chat, writes **weekly insights** on the Progress tab and estimates the calories in a **meal photo** in Add food. It is powered by Claude, an AI made by Anthropic. The first time you use it, the app tells you what will be sent and asks you to agree. Nothing is sent before that, and after that only when you ask (send a question, tap *Get my insights* or take a meal photo). You can turn the AI coach off in **Profile → Settings**.

**What is sent when you ask:**

- your question and the earlier messages of the chat (up to 20), or your meal photo (made smaller first) and an optional note;
- a text summary of your data from the app: for each of the last 14 days (28 for insights) your steps, water, food calories, calories burned and active minutes; your workouts (type, date, time taken, distance and calories); today's food log (time, meal, calories and the names of foods); your weight, weight trend and BMI; your plan and daily targets; your age, sex, height, activity level and units; and today's date and time.

**Not sent:** your username, your profile photo, GPS routes or places.

**How it travels:** from the app to our server (a Supabase Edge Function, which checks your anonymous account and counts how many requests you made today), then to Anthropic, which writes the answer and sends it back. Anthropic processes this data for us as a service provider and, under its commercial terms, does not use it to train its AI. Anthropic may keep requests for a limited time to keep its service safe; see Anthropic's privacy policy.

**What is kept:**

- On your phone: the chat (until you clear it in the Coach screen or delete your data) and your latest weekly insights.
- On our server: only the number of AI requests per day, not their content, until you delete your data.
- Meal photos are not kept. The app deletes its copy as soon as the photo is sent.
- If you tap **Report** on an answer, the text of that answer and the reason you chose are kept so we can review it, until you delete your data.

AI answers can be wrong. They are general wellness information, not medical advice.

## Crash reports and usage statistics

- **Crash reports (Sentry).** If the app crashes or hits an error, a report is sent so the problem can be fixed. It holds the error, where it happened, the phone model, system version, app version and a random install id. It never holds your username, photo, routes or health values. We turned on Sentry's setting that stops it storing IP addresses. Reports are kept for up to 90 days. They are **on by default**; turn them off in **Profile → Settings**.
- **Usage statistics (PostHog, EU servers).** These are **off unless you turn them on** in Profile → Settings. When on, the app sends event names only, for example "walk saved", with a random id. No health values and no location. Location lookup from the IP address (GeoIP) is turned off. Kept for up to 12 months. Turning it off stops sending and forgets the random id.

The app does not track you across other apps or websites.

## Maps

Saved routes are shown on a map. The map pictures (tiles) come from:

- **OpenFreeMap**, using OpenStreetMap data (© OpenStreetMap contributors), for the normal map, and
- **MapTiler** (Switzerland), only for the satellite, 3D and replay views.

To send the right pictures, these services receive your device's IP address and the map area you are looking at. Nothing else: not your route as a whole, your username or any health data. Offline, the app draws the route without a map.

## Permissions

- **Physical activity (Android) / Motion & Fitness (iPhone):** to count steps with the phone's own step sensor. On Android, counting runs as a "health" foreground service with a notification that shows today's steps. You can turn step counting off in Profile.
- **Location, precise, "while using the app" only:**
  - while you record a walk, run, ride or hike that you started. Recording continues with the screen locked, shown by a notification on Android and the location indicator on iPhone;
  - while the Activity start screen is open, to warm up the GPS. This stops after at most 3 minutes and is not saved.

  The app never asks for location "all the time" and does not use location at any other time. Timed workouts do not use location.
- **Notifications:** for reminders and the step counter notification. Reminders are scheduled on your phone; no server sends them.
- **Camera and photos:** only when you take or pick a profile photo, scan a move code, or take or pick a meal photo for the AI coach. A profile photo is shrunk to a small picture stored inside the app. A meal photo is sent once for the calorie estimate and not kept.
- **Apple Health (iPhone, optional):** if you choose, the app reads your step count from Apple Health instead of counting itself. It only reads steps and never writes anything. This happens on the phone; Apple Health data is not sent to us except as part of your daily step totals if you use Sync.

## Legal bases (EU, UK and similar laws)

- **Your explicit consent** (GDPR Article 9(2)(a)) for uploading health data when you tap Sync now, join the leaderboard or use the AI coach. You can withdraw it at any time by deleting your data, leaving the leaderboard or turning the AI coach off.
- **Our legitimate interest** in fixing bugs, for crash reports. You can object by turning them off.
- **Your consent** for usage statistics.
- Data that stays only on your phone is under your control, not ours.

## Service providers

| Provider | What for | Data it receives | Where |
|---|---|---|---|
| Supabase Inc. | Optional backup, move to a new phone, leaderboard, AI coach (passes requests on and counts them) | Your synced data under an anonymous account; AI requests on their way to Anthropic | USA (servers on Amazon Web Services) |
| Anthropic PBC | AI coach: chat answers, weekly insights, meal photo calories (only when you use them) | Your question or meal photo and the data summary described above | USA |
| Sentry (Functional Software Inc.) | Crash reports | Error details, phone model, app version, random id | USA |
| PostHog | Usage statistics (opt-in) | Event names, random id | EU |
| OpenFreeMap | Map pictures | IP address, map area shown | Free public service (openfreemap.org) |
| MapTiler AG | Satellite and 3D map pictures | IP address, map area shown | Switzerland |
| Apple Health | Optional step source on iPhone | Nothing from us; read on the phone only | On your device |

These providers process data only to provide their service to us.

## International transfers

Some providers are in the USA. Where the law needs it, transfers rely on the providers' Standard Contractual Clauses or the EU–US Data Privacy Framework.

## How long data is kept

- **On your phone:** until you delete it or uninstall the app.
- **Backup, leaderboard and AI request counts:** until you delete it. "Delete my data" removes it at once; server backups may keep a copy for up to 30 days before it is gone for good.
- **Crash reports:** up to 90 days. **Usage statistics:** up to 12 months.

## Your rights

- **See and export** your data: Profile → Your data → Export (JSON or CSV).
- **Delete** your data: Profile → Your data → Delete my data. This deletes the backup first, then everything on the phone. Lost your phone? Email us ([how](delete-data.html)).
- **Withdraw consent** at any time: leave the leaderboard, stop syncing and delete your data, turn the AI coach off, or turn off statistics.
- **Object** to crash reports: turn them off in Profile → Settings.
- **Correct** your data: edit it in the app.
- **Complain** to a data protection regulator in your country.

Depending on where you live (for example the GDPR in the EU, UK GDPR, the DPDP Act in India, or US state laws), you may have more rights. Email us to use them.

## Consumer health data (USA)

This section is our consumer health data privacy policy under the Washington My Health My Data Act, Nevada law and similar US state laws.

- **What we collect:** steps, workouts and routes, weight, height, sex, birth date, water and calories, and the targets worked out from them.
- **Why:** to show your progress and plan on your phone and, only if you choose, to back it up, move it to a new phone, show your totals on the leaderboard and get answers from the AI coach.
- **Where it comes from:** from you and your phone's sensors (and Apple Health if you choose).
- **Shared with:** our processors Supabase (only if you sync, join the leaderboard or use the AI coach) and Anthropic (only when you use the AI coach), and other leaderboard players who see your username and totals (only if you join). No one else.
- **Never sold.** We do not sell consumer health data and do not use it for ads.
- **Your rights:** see, export and delete it in the app, or email us. We answer within 30 days, and you may appeal a refusal by replying to our answer.

## Children

Paila is not designed for children. You must be at least 13 to use it, or 16 in EU countries that require it unless a parent or guardian agrees. The setup does not accept ages under 13. If you think a child has given us data, email us and we will delete it.

## We do not sell or share personal information

We do not sell your personal information and we do not "share" it for cross-context behavioural advertising, as those terms are used in the California Consumer Privacy Act. There are no ads in the app.

## Security

- Data on your phone is kept in the app's private storage.
- Everything sent over the internet uses HTTPS.
- In the backup, row-level security lets each anonymous account see only its own rows.
- The account has no email, phone or password to steal. The move code is stored only as a hash and expires after 15 minutes.

No system is perfectly safe. Keep your phone locked.

## Changes

If this policy changes, the new version will be posted here with a new date. For big changes, we will also tell you in the app.

## Contact

Nitesh, niteshconnect35@gmail.com

See also: [Terms of use](terms.html) · [Delete your data](delete-data.html)
