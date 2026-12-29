# Jiu-jitsu time tracking — design

**Goal:** record time spent on the mats alongside gym workouts, and see weekly, monthly and yearly totals.

## Decisions (taken by the builder; overturn any of them)

- **Separate record, not a workout.** A jiu-jitsu session is `{ date, minutes, kind, notes? }` in its own table (`bjjSessions`, Dexie v3). It is not a gym workout, so it does not count towards Home's workout summary or streak, does not move the strength-plan queue, and does not appear in History.
- **Kinds:** Class, Open mat, Private, Competition. Default Class.
- **Duration in minutes**, 1–600, entered with − / + in 15-minute steps plus quick picks (60, 75, 90, 120). Shown as "1 h 30 min".
- **Home:** a "Jiu-jitsu" card under the next-workout card: this week's time and session count, "Log session" (opens a sheet) and a link to the jiu-jitsu page.
- **Jiu-jitsu page** (`#/bjj`): totals for this week, this month, this year and all time; a bar chart of the last 12 weeks (Monday–Sunday, like the rest of the app); every session newest first, tap to edit or delete.
- **Backups:** format version 3 adds `bjjSessions`; version 1 and 2 files still restore (no sessions). CSV export adds one row per session (exercise "Jiu-jitsu (Class)", etc.) and a `minutes` column.
- **Sample data** adds Tuesday/Thursday classes and some Saturday open mats, removed by "Clear sample data".
- Future-dated sessions are kept but not counted in totals.
