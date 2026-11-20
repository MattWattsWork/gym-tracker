# Stage (a): Data Layer and Workout Logging — Implementation Plan

> Executed inline in the authoring session, task by task, test-first for `src/lib` and `src/db`. Spec: `docs/superpowers/specs/2026-11-20-gym-tracker-design.md`.

**Goal:** A runnable app where you can start a workout, add exercises (from the starter list or new), log/edit/delete sets with prefill and "repeat last set", and edit/delete workouts and exercises.

**Architecture:** Pure calculation functions in `src/lib` (no React, no Dexie) feed a thin Dexie repository in `src/db/repo.ts`. React pages read through `useLiveQuery`, so every write re-renders automatically. HashRouter for routing.

**Tech stack:** React, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Dexie 4 + `dexie-react-hooks`, `react-router`, `lucide-react`, Vitest + `fake-indexeddb`.

## Global constraints

- £0: only free open-source packages; no network calls at runtime (system fonts, no CDNs).
- Weights stored in kg; display converts.
- Dates stored as local `YYYY-MM-DD`.
- Tap targets ≥ 48px; input font ≥ 16px; weight `inputmode="decimal"`, reps `inputmode="numeric"`.
- Dark mode via `prefers-color-scheme` (manual override arrives in stage d).

---

### Task 1: Scaffold

**Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/vite-env.d.ts`

- [ ] Write config files by hand (no interactive scaffolder); scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`), `test:watch`.
- [ ] `npm install` runtime deps: `react react-dom react-router dexie dexie-react-hooks lucide-react`; dev deps: `vite @vitejs/plugin-react typescript @types/react @types/react-dom tailwindcss @tailwindcss/vite vitest fake-indexeddb`.
- [ ] `npm run build` succeeds with a placeholder page.
- [ ] Commit `chore: scaffold Vite + React + TS + Tailwind`.

### Task 2: Calculations, units and parsing (TDD)

**Files:** `src/lib/calc.ts`, `src/lib/units.ts`, `src/lib/parse.ts`, `src/lib/dates.ts`, tests beside each as `*.test.ts`.

**Produces:**
- `estimateOneRepMax(weightKg: number, reps: number): number`
- `setVolume(s: SetLike): number`, `totalVolume(sets: SetLike[]): number`
- `topSet<T extends SetLike>(sets: T[]): T | undefined`, `bestOneRepMax(sets: SetLike[]): number`
- `type WeightUnit = 'kg' | 'lb'`; `kgToDisplay(kg, unit): number`; `displayToKg(value, unit): number`; `formatWeight(kg, unit): string`; `weightStep(unit): number`
- `parseWeight(text: string): number | null`; `parseReps(text: string): number | null`
- `todayISO(): string`; `formatDate(iso: string): string`

**Test cases:**
- `estimateOneRepMax(100, 1) === 100`; `(100, 10) ≈ 133.33`; `(60, 5) === 70`; `(100, 0) === 0`; `(0, 10) === 0`
- `totalVolume([{60,10},{60,8}]) === 1080`; `topSet` picks heaviest, tie → more reps; empty → `undefined`
- `kgToDisplay(100,'lb') === 220.5`; `displayToKg(135,'lb')` round-trips to 135; `formatWeight(62.5,'kg') === '62.5 kg'`; `formatWeight(60,'kg') === '60 kg'`
- `parseWeight('62,5') === 62.5`; `'0' → 0`; `'' / '-5' / 'abc' / '5000' → null`
- `parseReps('8') === 8`; `'0' / '8.5' / '' → null`

- [ ] Write tests, run (fail), implement, run (pass), commit `feat: calculation, unit and parsing helpers`.

### Task 3: Prefill logic (TDD)

**Files:** `src/lib/prefill.ts`, `src/lib/prefill.test.ts`

**Produces:**
- `interface SessionSet { workoutId: number; workoutDate: string; setNumber: number; weightKg: number; reps: number }`
- `previousSessionSets(sets: SessionSet[], current: { id: number; date: string }): SessionSet[]`
- `prefillForSet(nextSetNumber: number, currentSets: SetLike[], previousSets: SetLike[] (sorted by setNumber)): SetLike | null`

**Test cases:** picks latest earlier workout; ignores current and later workouts; same date with lower id counts as earlier; result sorted by setNumber; prefill rules 1–4 from the spec.

- [ ] Write tests, fail, implement, pass, commit `feat: prefill rules`.

### Task 4: Database, repository and starter exercises (TDD with fake-indexeddb)

**Files:** `src/db/db.ts`, `src/db/seed.ts`, `src/db/repo.ts`, `src/db/repo.test.ts`

**Produces:** `db` (Dexie instance, tables `exercises`, `workouts`, `workoutExercises`, `sets`); types `Exercise`, `Workout`, `WorkoutExercise`, `WorkoutSet`; `STARTER_EXERCISES`, `MUSCLE_GROUPS`; repo functions:
`createWorkout(date?, notes?)`, `updateWorkout(id, changes)`, `deleteWorkout(id)`, `createExercise(name, muscleGroup?)`, `updateExercise(id, changes)`, `deleteExercise(id)`, `countSetsForExercise(id)`, `addExerciseToWorkout(workoutId, exerciseId)`, `removeExerciseFromWorkout(workoutId, exerciseId)`, `addSet(workoutId, exerciseId, weightKg, reps)`, `repeatLastSet(workoutId, exerciseId)`, `updateSet(id, changes)`, `deleteSet(id)`, `getPrefill(workoutId, exerciseId)`, `DuplicateExerciseError`.

**Test cases:** new DB contains the starter exercises; duplicate name (different case) throws; `addSet` numbers 1,2,3; `deleteSet` renumbers to 1..n; `addExerciseToWorkout` is idempotent and positions increase; `deleteWorkout` and `deleteExercise` cascade; `repeatLastSet` copies weight/reps; `getPrefill` uses the previous session.

- [ ] Write tests, fail, implement, pass, commit `feat: Dexie schema, repository and starter exercises`.

### Task 5: Logging UI

**Files:** `src/settings.ts`, `src/components/{Layout,BottomNav,ConfirmDialog,NumberField,SetEntry,SetRow,ExerciseCard,ExercisePicker,ExerciseForm,Sheet,Toast}.tsx`, `src/pages/{HomePage,WorkoutPage,ExercisesPage,HistoryPage,ProgressPage,SettingsPage}.tsx`, `src/App.tsx`, `src/main.tsx`.

- [ ] Routes: `/`, `/workout/:id`, `/history`, `/progress`, `/exercises`, `/settings` (History/Progress/Settings show a "coming in stage …" note).
- [ ] Home: Start workout (creates today's workout, opens it); Continue card for workouts dated today.
- [ ] Workout page: date picker, notes (saved on blur), exercise cards with sets, entry row with prefill, ± steppers, Add set, Repeat last set, tap set to edit/delete, remove exercise, delete workout (confirm).
- [ ] Exercise picker: search, grouped list, already-added marked, create new on the fly with optional muscle group.
- [ ] Exercises page: search, add, edit, delete (confirm shows set count).
- [ ] `navigator.storage.persist()` at startup.
- [ ] `npm run build` and `npm test` pass; commit `feat: workout logging UI`.

### Task 6: Browser check

- [ ] Run dev server, check at 390×844 in light and dark: start workout, add exercise, log sets, prefill on a second workout, repeat set, edit/delete set, create exercise, delete workout.
- [ ] Fix anything found; commit.
