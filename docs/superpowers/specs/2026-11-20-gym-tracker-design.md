# Gym Tracker — Design

Date: 2026-11-20. Status: approved.

## Goal

A simple, fast Progressive Web App for logging gym workouts on an iPhone and tracking progress over time. Everything runs on the phone. Total running cost: £0, now and as usage grows.

## Decisions from Q&A

- Primary device: **iPhone** (Safari / home-screen web app). Android covered in README only.
- Streak: **consecutive Monday–Sunday weeks with at least one workout**. The current week does not break the streak until it ends with no workout.
- Hosting: **GitHub Pages**, public repository, deployed by GitHub Actions. Free address `<username>.github.io/gym-tracker`.
- Exercise list: **preloaded** with ~28 common lifts and muscle groups, created once when the database is first made. Fully editable.

## Stack

React + TypeScript + Vite, Dexie.js (IndexedDB) with `dexie-react-hooks`, Recharts, Tailwind CSS v4, `react-router` (HashRouter, so GitHub Pages needs no SPA fallback), `vite-plugin-pwa`, `lucide-react` icons, Vitest + `fake-indexeddb` for tests. All MIT / Apache / ISC. No paid add-ons (Dexie Cloud, Tailwind Plus) are used.

## Data model

All weights are stored in kilograms. The kg/lb setting only changes display and input.

| Table | Fields | Notes |
|---|---|---|
| `exercises` | id, name, muscleGroup?, createdAt | Names unique, case-insensitive (checked in code). |
| `workouts` | id, date (`YYYY-MM-DD` local), notes?, isSample?, createdAt | `isSample` marks demo data so it can be cleared alone. |
| `workoutExercises` | id, workoutId, exerciseId, position | Keeps exercise order; keeps an exercise added before its first set. |
| `sets` | id, workoutId, exerciseId, setNumber, weightKg, reps, createdAt | `setNumber` is 1..n per workout+exercise, renumbered after a delete. |

IDs are Dexie auto-increment integers.

## Calculation rules

- Estimated 1RM: Epley, `weight × (1 + reps / 30)`, except a 1-rep set returns the weight itself. Reps ≤ 0 or weight ≤ 0 gives 0.
- Volume: sum of `weight × reps` over sets.
- Top set: heaviest weight; ties broken by more reps.
- Personal records (checked against every earlier set of the same exercise, ordered by workout date, then workout id, then set number):
  - heaviest weight
  - best estimated 1RM
  - most reps at exactly that weight — only when that weight has been lifted before
  - The first-ever session of an exercise sets the baseline and shows no PR badges.
  - Bodyweight sets (0 kg) only count for rep PRs.
- Prefill for set N of an exercise:
  1. set N of the last earlier session of that exercise, if it exists;
  2. otherwise the last set already logged in this workout for that exercise;
  3. otherwise the last set of the last earlier session;
  4. otherwise empty.
  "Last earlier session" = the workout with the greatest (date, id) strictly before the current workout's (date, id).
- "Repeat last set" immediately adds a copy of the last set logged in this workout for that exercise.
- Week starts Monday. "This month" = calendar month.

## Behaviour

- Delete exercise with logged sets: confirm shows the set count; its sets and workout links are deleted too.
- Delete workout: deletes its sets and workout links.
- Import JSON replaces all data, after the file is validated and the user confirms.
- CSV export: one row per set (date, notes, exercise, muscle group, set number, weight kg, reps, estimated 1RM).
- Sample data: flagged `isSample`; "Clear sample data" removes only sample workouts and their sets.
- Dark mode follows the phone by default; Settings can force light or dark.

## iPhone specifics

- Weight input `inputmode="decimal"`; reps input `inputmode="numeric"`. Inputs at least 16px so Safari does not zoom on focus. Comma decimal separator accepted.
- Safe-area padding (`viewport-fit=cover`), bottom navigation in thumb reach, tap targets at least 48px.
- Home-screen web apps have storage separate from Safari: the app shows an install hint when opened in a Safari tab.
- App calls `navigator.storage.persist()`; Settings shows the date of the last backup.
- Export uses the Web Share API with files (iOS share sheet → Save to Files), falling back to a download link.

## Screens

Home (summary + start/continue workout), Workout (log and edit; also the detail view opened from History), History, Exercises, Progress, Settings. Bottom navigation: Home, History, Progress, Exercises, Settings.

## Folder structure

```
gym-tracker/
├─ .github/workflows/deploy.yml
├─ public/                 icons
├─ src/
│  ├─ lib/                 pure logic, unit-tested: calc, prs, stats, prefill, units, parse, dates
│  ├─ db/                  db (schema), repo (CRUD), seed, backup
│  ├─ pages/               Home, Workout, History, Exercises, Progress, Settings
│  ├─ components/          shared UI
│  ├─ settings.ts          unit + theme preferences (localStorage)
│  └─ App.tsx, main.tsx, index.css
├─ index.html, vite.config.ts, package.json, tsconfig.json
└─ README.md
```

## Stages (check in with the user after each)

a. Scaffold, database, starter exercises, workout logging (prefill, repeat last set, edit/delete), Exercises page, basic Home. Tests: calc, units/parse, prefill, repo.
b. History list, filter/search by exercise, open workout.
c. Progress charts (top set, estimated 1RM, volume), PRs with live highlight, summary (week, month, streak), sample data + clear. Tests: PRs, stats.
d. Export JSON/CSV, import JSON, Settings (units, theme, backup date), PWA (offline, icons, iOS meta), GitHub Actions deploy, README.

## Cost check

- Libraries: open source, free.
- GitHub Pages: free for public repos (private would need a paid plan). Soft limits (1 GB site, 100 GB/month bandwidth) throttle rather than bill; the app is about 1 MB.
- GitHub Actions: free unlimited minutes for public repos.
- Address: free `github.io` subdomain; no custom domain.
- iPhone install via Add to Home Screen: no Apple developer account.
- No server, hosted database, paid API, web fonts or analytics, so growth in usage cannot create a cost.

## Testing

Vitest unit tests for all `src/lib` functions and the Dexie repository (with `fake-indexeddb`). UI checked in a browser at iPhone size; the final on-device check is done by the user after deployment.
