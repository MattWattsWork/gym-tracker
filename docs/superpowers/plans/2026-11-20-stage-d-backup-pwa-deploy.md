# Stage (d): Backup, Settings, PWA and Deploy — Implementation Plan

> Executed inline, test-first for `src/lib`. Spec: `docs/superpowers/specs/2026-11-20-gym-tracker-design.md`.

**Goal:** Export all data (JSON and CSV) and restore from JSON; a Settings page with kg/lb, theme and backup status; an installable PWA that works offline; automatic deploys to GitHub Pages; a step-by-step README.

## Decisions

- **Backup file:** `{ app: "gym-tracker", version: 1, exportedAt, exercises, workouts, workoutExercises, sets }`, ids kept so links survive a round trip. File names `gym-tracker-backup-YYYY-MM-DD.json` and `gym-tracker-sets-YYYY-MM-DD.csv`.
- **Import** checks the whole file before touching anything: app/version, field types, dates, weights ≥ 0, whole reps ≥ 1, unique ids, unique exercise names, and every link/set pointing at a real workout and exercise. Errors list the first few problems. On success a confirm shows what will be replaced; then all four tables are replaced in one transaction.
- **CSV:** one row per set (date, workout notes, exercise, muscle group, set number, weight kg, reps, est. 1RM kg), oldest first. Quotes and commas escaped; text starting with `= + - @` is prefixed with `'` so spreadsheets don't run it as a formula.
- **Saving files:** on touch devices that can share files (iPhone), the share sheet opens (Save to Files); otherwise a normal download. If the share sheet is refused, fall back to download. "Last backup" (JSON only) is stored with the settings; Home nudges after 10+ workouts if there has never been a backup or it is over 30 days old.
- **Theme:** System / Light / Dark. Tailwind's `dark:` variant switches to a `.dark` class on `<html>`, set before first paint by a tiny inline script to avoid a flash.
- **PWA:** `vite-plugin-pwa` (generateSW, auto-update), precaches everything, `base: './'` so it works at any GitHub Pages path. Icons generated once from `public/icon.svg` with `@vite-pwa/assets-generator` and committed. iOS meta tags; `apple-mobile-web-app-status-bar-style: default`.
- **Install hint:** on iPhone Safari (not yet installed) Home shows how to Add to Home Screen and warns that the installed app keeps its own data; on Android/desktop Chrome an **Install app** button uses `beforeinstallprompt`. Dismissible.
- **Deploy:** GitHub Actions on push to `main`: `npm ci`, `npm test`, `npm run build`, upload `dist`, deploy to Pages. Free for public repos.
- **Known, accepted:** `npm audit` reports 4 moderate advisories in `glob`/`minimatch` used by `workbox-build` at build time only (not shipped to the phone). The suggested fix downgrades the PWA plugin, so it is not applied.

### Task 1: Backup helpers (TDD)
`src/lib/csv.ts`, `src/lib/backup.ts` (+ tests): `toCsv(rows)`, `parseBackup(text)`, `backupToCsvRows(data)`.
`src/db/backup.ts`: `exportBackup()`, `importBackup(data)`; `src/files.ts`: `saveFile(blob, name)`.

### Task 2: Settings page
Units, theme, backup export/import with last-backup status, storage status, sample data, about.

### Task 3: PWA
Plugin config, icons, `index.html` meta, `InstallHint`, backup nudge.

### Task 4: Deploy workflow and README

### Task 5: Checks
Round-trip export → clear → import in the browser; CSV opens correctly; `npm run build && npm run preview`, then reload offline from the service worker; manifest and icons served.
