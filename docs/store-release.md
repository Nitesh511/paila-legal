# Step 18: device testing and store release checklist

Written from the code as it is (Steps 1–17). The items marked **decide** need you before the first upload.

## 1. Before the first store build (decide)

- [ ] **App id.** `com.healthy.app` (Android package and iOS bundle id) is very generic. Play may refuse it as taken, and it can never be changed after the first upload. Pick a domain-style id, for example `com.<yourname>.healthy`, and set it in `app.json` (`android.package`, `ios.bundleIdentifier`).
- [ ] **Remove `android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK`** from `app.json` → `android.permissions`. The app only plays short UI sounds, never in the background. Play asks for a declaration (and a video) for every foreground-service type, and this one would likely be rejected. The two types the app really uses are `health` (step counter) and `location` (walks).
- [ ] **EAS environment variables.** `.env.local` is not uploaded to EAS. In expo.dev → Project → Environment variables, add these for the *preview* and *production* environments:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_KEY`
  - optionally `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST`
- [ ] **Supabase:** run every file in `supabase/migrations/` (three so far). Keep anonymous sign-ins on. Turn on CAPTCHA (Turnstile) before launch; the app does not send a CAPTCHA token yet, so this needs a small change first.

## 2. Device test pass (one Android and one iPhone if possible)

- **Fresh install:** intro → welcome → onboarding → plan → Home.
- **Steps (phone mode):**
  - Walk around and see the ring move.
  - Kill the app; the notification keeps counting.
  - Restart the phone; counting resumes.
- **Steps:** connect Health Connect / Apple Health, then disconnect.
- **Walk recording:**
  - Start, pause, resume and stop.
  - Kill the app during a walk and reopen; the walk is still there.
  - Save, then open the map in History.
  - Turn mobile data off and check the map falls back to the route drawing.
- **Units:** imperial everywhere (Home, Progress, History, Activity, rulers).
- **Reminders:** set all three and wait for one. Turn notifications off in system settings; the app shows the warning.
- **Badges:** save a walk → "First walk" confetti and sheet; Progress shows it.
- **Sync now:** check the rows in the Supabase Table Editor; edit something and sync again.
- **Move to a new phone:** make a code on phone A, scan it on phone B (fresh install → "Moving from another phone?"). Phone B shows the same player and history; phone A says it moved.
- **Export:** JSON and CSV open in another app.
- **Delete my data:** the app is like a fresh install, and the rows are gone in Supabase.
- **Accessibility:** turn on Reduce Motion (no confetti or parallax) and a large font size.
- **Dark mode** on every screen.

## 3. Store forms: answers that match the code

**Google Play, Data safety:**
- **Data collected** (only when the user taps *Sync*; everything else stays on the phone):
  - **Health and fitness:** steps, weight, water and food calories, walks.
  - **Location:** approximate and precise, from walk routes.
  - **App info and performance:** crash logs (if Sentry is on).
  - **App activity:** app interactions (if PostHog is on, opt-in).
- **Purpose:** app functionality (backup and move to a new phone); analytics (crash logs, usage stats).
- **Encrypted in transit:** yes. **Users can request deletion:** yes, in the app ("Delete my data"). Play also needs a **web page** that explains deletion.
- **Not collected:** name, email, phone, contacts, photos (own profile photos are uploaded only for backup; declare *Photos* if you keep that).

**Other Play forms:**
- **Foreground service types:** `health` (step counter) and `location` (walks started by the user). Play asks for a short video of each.
- **Health Connect:** the declaration form for `READ_STEPS`.
- **Background location:** not requested; nothing to declare.

**Apple:**
- **App Privacy:** the same categories as above. "Data linked to you": no (anonymous ids only). Tracking: no.
- **HealthKit:** explain the step reading in the review notes. No background delivery.
- **Location "When In Use"** plus the `location` background mode: the review notes should say it records a walk the user started, with a visible indicator.

**Both stores need:**
- A privacy policy URL that covers health and location data, the optional backup, deletion, and Sentry/PostHog.
- A "not medical advice" line (already shown in onboarding).

## 4. Build and submit

```bash
npx eas-cli@latest build --profile production --platform android   # .aab for Play
npx eas-cli@latest build --profile production --platform ios
npx eas-cli@latest submit --platform android                        # needs a Play service-account key
npx eas-cli@latest submit --platform ios                            # needs an App Store Connect app
```

Start with Play **internal testing** and TestFlight, then open testing, then production.
