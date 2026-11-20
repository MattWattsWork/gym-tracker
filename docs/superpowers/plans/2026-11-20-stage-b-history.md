# Stage (b): Workout History — Implementation Plan

> Executed inline, test-first for `src/lib`. Spec: `docs/superpowers/specs/2026-11-20-gym-tracker-design.md`.

**Goal:** List past workouts newest first (date, exercises, total sets), open any one in full, and filter the list by exercise.

**Architecture:** A pure `src/lib/history.ts` turns raw rows (workouts, workout-exercise links, sets, exercises) into sorted summaries, filters them, groups them by month and picks the most-logged exercises for quick filter chips. `HistoryPage` loads the four tables with one `useLiveQuery` and renders the result. The filter text lives in the URL (`#/history?q=…`), so it survives opening a workout and coming back. The Workout page gains a read view for past workouts.

## Decisions

- Filter = case-insensitive substring match on exercise name. Chips for the 8 most-logged exercises fill the box in one tap.
- While filtering, each workout shows the matching exercise's sets inline (e.g. `Bench Press  62.5×8, 60×7, 60×7 kg`) so sessions can be compared without opening them.
- Month headers ("November 2026"); dates read "Today", "Yesterday", else "Fri 13 Nov 2026".
- 40 workouts at a time with a "Show older workouts" button.
- Empty workouts are listed ("No sets") so they can be found and deleted.
- Workout page: workouts dated today open ready for logging; older ones open as a clean read view with an **Edit** button. Edit shows the entry rows, date/notes fields, remove/delete buttons; **Done** returns to the read view.
- Exercises that have sets but no link row (possible after an import) still appear, after the linked ones.

### Task 1: History helpers (TDD)

**Files:** `src/lib/history.ts`, `src/lib/history.test.ts`, `src/lib/dates.ts` (+ test)

**Produces:**
- `summariseWorkouts({ workouts, links, sets, exercises }): WorkoutSummary[]` — newest first by (date, id)
- `WorkoutSummary { id, date, notes?, totalSets, exercises: ExerciseSummary[] }`, `ExerciseSummary { id, name, sets: SetLike[] }`
- `filterByExercise(summaries, query): WorkoutSummary[]` (each result also carries `matches: ExerciseSummary[]`)
- `groupByMonth(summaries): { key: 'YYYY-MM'; label: string; workouts }[]`
- `topExercises(summaries, limit): { id, name, count }[]`
- `compactSets(sets, unit): string`
- `dayLabel(iso, todayIso): string`, `formatMonth('YYYY-MM'): string`

**Tests:** ordering (date desc, same-date id desc); exercise order from link position plus unlinked extras; set counts; filter case-insensitivity and `matches`; empty query returns all; month grouping order/labels; top-exercise ranking with name tie-break; compact set text incl. bodyweight and lb; Today/Yesterday/other labels.

### Task 2: History page

**Files:** `src/pages/HistoryPage.tsx`, `src/components/WorkoutListItem.tsx`, `src/App.tsx`, `src/pages/ComingSoon.tsx`

- [ ] Search box bound to `?q=` (replace, not push); chips; month sections; list items link to `/workout/:id`; "Show older workouts"; empty states (no workouts / no matches).

### Task 3: Workout read view

**Files:** `src/pages/WorkoutPage.tsx`, `src/components/ExerciseCard.tsx`, `src/components/SetRow.tsx`

- [ ] `editing` defaults to "workout is dated today or just created"; header Edit/Done button; read view hides entry rows, trash buttons, add/delete buttons and shows notes as text; set rows are plain text in read view.

### Task 4: Browser check

- [ ] Several workouts across two months; list order, counts, month headers, filter by typing and by chip, inline matching sets, back from a workout keeps the filter, read view → Edit → Done.
