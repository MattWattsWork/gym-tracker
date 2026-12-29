# Gym Tracker

A fast, simple workout log for your phone. Add it to your home screen and it works like an app, even offline in a gym with no signal.

- **A built-in 12-week strength plan:** Home shows the next session, with each exercise's target and a suggested weight. One tap starts it.
- **Log workouts quickly:** large buttons, ± steppers, weight and reps pre-filled from last time, one-tap "Repeat" for the last set.
- **History:** every workout, newest first, filterable by exercise.
- **Progress:** charts of your top set, estimated one-rep max (Epley) and volume for each exercise, plus personal records.
- **Personal records (PRs):** a "New PR!" message and badge the moment you log one.
- **Summary:** workouts this week and this month, and your weekly streak.
- **Your data stays yours:** everything is stored on your phone. No account, no server, no ads, no tracking. Export a backup any time.
- **Costs nothing to run.** See [Costs](#costs).

---

## 1. What you need

All free:

| Tool | Why | Get it |
|---|---|---|
| Node.js 22 (LTS) | Runs and builds the app on your computer | <https://nodejs.org> |
| Git | Uploads the code to GitHub | <https://git-scm.com> |
| A GitHub account | Hosts the app online | <https://github.com/signup> (only needed for step 3) |

Check they are installed by opening a terminal (PowerShell on Windows, Terminal on Mac) and running:

```bash
node --version
```

```bash
git --version
```

---

## 2. Run it on your computer

1. Open a terminal in the `gym-tracker` folder.
2. Install the libraries (first time only, takes a minute):

   ```bash
   npm install
   ```

3. Start the app:

   ```bash
   npm run dev
   ```

4. Open <http://localhost:5173> in your browser. Changes to the code appear instantly. Press `Ctrl+C` in the terminal to stop.

Other useful commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the unit tests (1RM, volume, PR detection, streaks, backups and more) |
| `npm run build` | Builds the finished app into the `dist` folder |
| `npm run preview` | Serves that build at <http://localhost:4173>. This version works offline after the first load. |
| `npm run icons` | Regenerates the app icons after you edit `public/icon.svg` |

**Trying it on your phone before deploying (optional).** Run `npm run dev -- --host`, then open the "Network" address it prints on your phone, with the phone on the same Wi-Fi. Logging works, but installing and offline mode need the secure (https) address you get in step 3. Anything you log this way stays on that test address only.

---

## 3. Put it online for free (GitHub Pages)

You do this once. After that, every update is one `git push`.

### 3a. Create the repository

1. Sign in at <https://github.com>, click **+** (top right) → **New repository**.
2. Repository name: `gym-tracker`.
3. Choose **Public**. GitHub Pages is free for public repositories. Only the code is public: your workouts never leave your phone.
4. Leave "Add a README", ".gitignore" and "license" **unticked** (the project already has its files).
5. Click **Create repository**.

### 3b. Turn on GitHub Pages

1. In the new repository, open **Settings** → **Pages** (left sidebar).
2. Under **Build and deployment → Source**, choose **GitHub Actions**.

### 3c. (Recommended) Keep your email address private

Each commit records a name and email, and they become public with the code. This project is set up with a neutral placeholder (`gym-tracker@localhost`). To have commits show as yours without exposing your email:

1. GitHub → your avatar → **Settings** → **Emails** → tick **Keep my email addresses private**, and copy the address ending in `@users.noreply.github.com`.
2. In the `gym-tracker` folder, run (with your details):

   ```bash
   git config user.name "Your Name"
   ```

   ```bash
   git config user.email "12345678+yourname@users.noreply.github.com"
   ```

### 3d. Upload the code

Replace `YOUR-USERNAME` with your GitHub username:

```bash
git remote add origin https://github.com/YOUR-USERNAME/gym-tracker.git
```

```bash
git push -u origin main
```

The first push opens a browser window asking you to sign in to GitHub. That's Git Credential Manager, which comes with Git for Windows.

### 3e. Wait for the deploy

1. Open the repository's **Actions** tab. A run called **Deploy to GitHub Pages** builds, tests and publishes the app (1–2 minutes).
2. When it shows a green tick, your app is live at:

   **`https://YOUR-USERNAME.github.io/gym-tracker/`**

If the run failed because Pages wasn't switched on yet (step 3b), switch it on, open the failed run and click **Re-run all jobs**.

### Updating the app later

Make your change, then:

```bash
git add -A
```

```bash
git commit -m "Describe the change"
```

```bash
git push
```

The site redeploys automatically. Installed phones fetch the new version in the background and use it the next time the app is opened. If you don't see it, close the app fully (swipe it away) and open it again.

---

## 4. Add it to your home screen

### iPhone (Safari)

1. Open `https://YOUR-USERNAME.github.io/gym-tracker/` in **Safari**.
2. Tap the **Share** button (a square with an arrow pointing up). On recent iOS versions it may be inside the **⋯** menu.
3. Scroll down and tap **Add to Home Screen**. If you see **Open as Web App**, leave it switched on. Tap **Add**.
4. Open **Gym Tracker** from the new icon. It opens full screen, without Safari's address bar.
5. Open it once while you have internet. After that it works offline.

> **Important on iPhone:** the home-screen app keeps its own storage, separate from Safari. Log your workouts in the home-screen app only. If you logged anything in a Safari tab first, open **Settings → Export backup** there, then **Settings → Restore from a backup** in the installed app.

### Android (Chrome)

1. Open `https://YOUR-USERNAME.github.io/gym-tracker/` in **Chrome**.
2. Tap **Install app** on the app's Home or Settings screen, or Chrome's **⋮** menu → **Add to Home screen** → **Install**.
3. Open **Gym Tracker** from the new icon.

---

## Strength plan

The app has a 12-week strength block built in: two full-body sessions a week (A and B), worked through in order on whatever days suit you.

- **Start with the strength test.** Home's first card is the test: work up to a heavy single (or a rep max of 5 or fewer) on squat, weighted pull-up, trap-bar deadlift and overhead press, and enter your bodyweight. The app estimates each one-rep max (Epley) and uses it for the main-lift weights.
- **Next workout.** Home always shows the next session you haven't done, e.g. "Week 3 · Session A", with every exercise's target (sets × reps, % of max, reps in reserve) and a suggested weight. Tap **Start** and the workout opens with everything added. A session counts as done once it has one set logged.
- **Missed a week?** Nothing breaks: the queue waits for you.
- **Suggested weights.** Main lifts use the percentage of your tested max. Secondary lifts go up about 2.5% when you hit every rep the week before (dumbbells in 2 kg steps), and stay put if you didn't. Weeks 6 and 12 are deloads.
- **Swaps.** Tap ⇄ on an exercise (before logging a set on it) to use the plan's alternative, e.g. lat pulldown for weighted pull-ups. Later sessions keep your choice until you swap back.
- **Holds and carries.** The dead hang records seconds; the farmer's carry records metres and the weight per hand.
- **After week 12** the retest sessions set your new maxes, and Home offers block 2.
- **Outside the plan.** "Log a workout outside the plan" works as before and doesn't move the queue.

The plan itself lives in `src/plan/strengthPlan.ts` and `src/plan/targets.ts`.

---

## Jiu-jitsu time

Home has a **Jiu-jitsu** card showing this week's time on the mats. Tap **Log jiu-jitsu** to record a session: date, time (quick picks for 1 h to 2 h, or − / + in 15-minute steps), type (class, open mat, private, competition) and optional notes.

Tap **All** for the jiu-jitsu page: totals for this week, month, year and all time, hours per week over the last 12 weeks, and every session (tap one to edit or delete it). Jiu-jitsu sessions are kept apart from gym workouts: they don't count towards the workout streak or move the strength plan. They are included in backups and the CSV export.

---

## 5. Your data and backups

- Everything is saved on the phone in the browser's database (IndexedDB). It survives closing the app and restarting the phone.
- **Deleting the home-screen app, or clearing Safari's website data, deletes your workouts.** Back up first.
- **Back up:** **Settings → Export backup (JSON)**. On iPhone the share sheet opens: choose **Save to Files** (iCloud Drive keeps it off the phone). Settings shows when you last backed up, and Home reminds you if it has been more than 30 days.
- **Restore or move to a new phone:** install the app on the new phone, then **Settings → Restore from a backup…** and pick the JSON file. The whole file is checked first. If anything is wrong, nothing changes. Restoring **replaces** all data on that phone.
- **Spreadsheet:** **Export sets for a spreadsheet (CSV)** gives one row per set for Excel or Numbers. A CSV can't be restored: keep the JSON for that.
- **Sample data:** **Settings → Load sample workouts** adds ten weeks of example training so you can see the charts working. **Clear sample data** removes only those workouts, never your own.

---

## Costs

Everything is £0, now and as your history grows:

| Part | Cost | Notes |
|---|---|---|
| Libraries (React, Vite, Dexie, Recharts, Tailwind, etc.) | £0 | All open-source (MIT/Apache/ISC). Paid add-ons such as Dexie Cloud and Tailwind Plus are **not** used. |
| Hosting (GitHub Pages) | £0 | Free for public repositories. Limits (1 GB site, 100 GB/month traffic) slow the site down rather than charge you; this app is about 1 MB. A private repository would need a paid GitHub plan, so keep it public. |
| Automatic deploys (GitHub Actions) | £0 | Unlimited free minutes for public repositories. |
| Web address | £0 | The free `github.io` address. No domain to buy. |
| Installing on iPhone / Android | £0 | "Add to Home Screen": no App Store, Play Store or developer account. |
| Database, server, APIs | £0 | There are none. Data lives on the phone, so more use can never create a bill. |

### Other free hosts

The `dist` folder is a plain static site, so any static host works. Use build command `npm run build` and output folder `dist`:

- **Cloudflare Pages:** free, unlimited bandwidth, and works with a private repository. Address: `gym-tracker.pages.dev`.
- **Netlify:** the free plan has monthly usage credits; if you ever exceeded them the site would pause, not charge you. Address: `gym-tracker.netlify.app`.

---

## How the numbers work

- **Estimated 1RM (Epley):** weight × (1 + reps ÷ 30). A single rep counts as the weight itself.
- **Volume:** the sum of weight × reps over all sets.
- **Top set:** the heaviest set of a session (ties go to more reps).
- **Personal records:** each set is compared with every earlier set of the same exercise (by date). A PR is a heavier weight than ever, a higher estimated 1RM than ever, or more reps than ever at a weight you have lifted before. Your first session of an exercise sets the baseline, so it shows no PRs. Bodyweight sets (0 kg) only count for rep PRs.
- **This week / this month:** workouts with at least one set. Weeks run Monday to Sunday.
- **Streak:** consecutive weeks with at least one workout. The current week doesn't break it until the week ends without a workout.
- **kg / lb:** weights are always stored in kg; the setting only changes what you see and type.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| The GitHub address shows a 404 or a blank page | Check **Settings → Pages → Source** is **GitHub Actions** and the latest Actions run is green. Use the address ending in `/gym-tracker/`. |
| An update doesn't appear on the phone | Close the app fully and reopen it. Occasionally it takes two launches. |
| My workouts are missing in the home-screen app | On iPhone the installed app and Safari have separate storage. Export from the one that has the data and restore into the other. |
| "Add to Home Screen" isn't in the share menu | Scroll the share sheet down, or tap **Edit Actions** to add it. Make sure you're on the `https://…github.io` address, not a local one. |
| A backup won't restore | The message lists what's wrong with the file, and nothing on the phone is changed. Only JSON backups exported by this app can be restored. |

---

## Project layout

```
src/
  lib/          calculations (1RM, volume, PRs, streaks, prefill, backups, CSV), each with Vitest tests
  db/           Dexie database: schema, data access, sample data, backup import/export
  pages/        Home, Workout, History, Progress, Exercises, Settings
  components/   shared UI pieces (set entry, charts, dialogs, …)
public/         app icon (icon.svg) and the generated PNG/ICO icons
.github/        GitHub Pages deploy workflow
docs/           design spec and the plan for each build stage
```

Built with React, TypeScript, Vite, Dexie.js (IndexedDB), Recharts, Tailwind CSS and vite-plugin-pwa.

A note for maintainers: `npm audit` reports moderate advisories in `glob`/`minimatch`, which `workbox-build` uses while building the service worker. They only run at build time on this project's own files and aren't shipped to the phone. The suggested fix would downgrade the PWA plugin, so it hasn't been applied.
