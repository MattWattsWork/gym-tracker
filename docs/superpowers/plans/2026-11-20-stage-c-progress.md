# Stage (c): Progress, Personal Records, Summary, Sample Data — Implementation Plan

> Executed inline, test-first for `src/lib` and `src/db`. Spec: `docs/superpowers/specs/2026-11-20-gym-tracker-design.md`.

**Goal:** Per-exercise progress charts (top set, estimated 1RM, volume), personal records with a live highlight when one is logged, a Home summary (workouts this week, this month, weekly streak), and removable sample workouts.

**Architecture:** Three pure modules — `lib/prs.ts` (PR detection and record tables), `lib/progress.ts` (one point per session), `lib/stats.ts` (week/month counts and weekly streak) — fed by small repo queries. Recharts draws one single-series line chart at a time. `db/sample.ts` generates deterministic demo workouts flagged `isSample`.

## Decisions

- **PR rules** (from the spec): compare each set with every earlier set of the exercise, ordered by (date, workout id, set number). Kinds: `weight` (heavier than ever, > 0 kg), `e1rm` (higher estimate than ever), `reps` (more reps than ever at exactly this weight, only if that weight was lifted before). The exercise's first session is the baseline: no badges. Ties are not PRs.
- **Live highlight:** after Add set / Repeat, the new set is checked; a PR shows an amber toast ("New PR · Heaviest weight 67.5 kg") and an amber **PR** badge on the set row. Badges also show on past workouts (a PR at the time).
- **Summary counts** only workouts with at least one set. Week = Monday–Sunday; month = calendar month. Streak = consecutive weeks with a workout, counting back from this week, or from last week if this week has none yet (shown as "Train this week to keep it").
- **Progress pages:** `/progress` lists exercises with logged sets (most recent first); `/progress/:id` shows a metric switch (Top set · Est. 1RM · Volume), the chart, record cards, a rep-records table, a "Show as table" view of the chart data, and a link to that exercise's History. Bodyweight-only exercises chart total reps instead.
- **Chart spec (dataviz skill):** one series, 2 px line `#059669`, 8 px dots; the all-time best point gets a larger `#d97706` dot with a surface ring (size and ring as the second cue, since amber/green CVD ΔE is 7.9). Sessions that set a new best at the time say "New best" in the tooltip and table. (Marking every new best in orange was tried first and was noise: with steady progress almost every point qualifies.) Plain dots hide above 40 sessions. Validated with `validate_palette.js` in light (surface `#ffffff`) and dark (surface `#18181b`). Grid and axes faint; crosshair + tooltip on hover/tap; time-scaled x-axis so gaps show.
- **Sample data:** about 10 weeks of Mon/Wed/Fri sessions ending yesterday, alternating A (Back Squat, Bench Press, Barbell Row) and B (Deadlift, Overhead Press, Pull-up) with steady progression and an occasional missed rep. Missing starter exercises are recreated. Loading twice does nothing. Clearing deletes only `isSample` workouts and their sets. Controls on Home (when empty), Progress (when empty) and a minimal Settings page.

### Task 1: PR, progress and stats helpers (TDD)

**Files:** `src/lib/prs.ts`, `src/lib/progress.ts`, `src/lib/stats.ts` + tests.

**Produces:**
- `type PrKind = 'weight' | 'e1rm' | 'reps'`; `interface HistorySet extends SetLike { id; workoutId; date; setNumber }`
- `sortChronologically(sets)`, `detectPrs(sets): Map<setId, PrKind[]>`, `exerciseRecords(sets): ExerciseRecords`, `describePr(kind, set, unit): string`
- `sessionSeries(sets): SessionPoint[]` with `{ workoutId, date, topSet, bestE1rm, volume, totalReps }`
- `weekStart(iso)`, `summaryStats(workoutDates, today): { thisWeek, thisMonth, streakWeeks, streakIncludesThisWeek }`

### Task 2: Sample data (TDD with fake-indexeddb)

**Files:** `src/db/sample.ts`, `src/db/sample.test.ts`; `src/db/repo.ts` gains `getPrMap(exerciseIds)` and `getSetPrs(setId)`.

### Task 3: Progress pages

**Files:** `src/pages/ProgressPage.tsx`, `src/pages/ExerciseProgressPage.tsx`, `src/components/ProgressChart.tsx`, `src/components/Segmented.tsx`, `src/theme.ts` (`useIsDark`).

### Task 4: Live PRs and Home summary

**Files:** `SetEntry.tsx` (toast), `SetRow.tsx` (badge), `ExerciseCard.tsx`/`WorkoutPage.tsx` (pass PR map), `HomePage.tsx` (stat tiles, sample-data prompt), `pages/SettingsPage.tsx` (sample data section).

### Task 5: Browser check

Load sample data; check Home tiles and streak; Progress list and each metric; tooltip; table view; log a heavier set and see toast + badge; clear sample data leaves real workouts.
