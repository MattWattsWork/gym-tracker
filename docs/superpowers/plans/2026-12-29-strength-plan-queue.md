# Strength Plan Queue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the owner's 12-week strength plan into the app as a queue. Home shows the next session with targets and suggested weights. One tap starts it pre-filled. Hangs and carries log seconds and metres.

**Architecture:** The plan is static data plus pure functions in `src/plan/` (targets, queue order, suggestion maths), unit-tested without a database. `src/db/plan.ts` joins that to Dexie: it starts sessions, derives queue state from logged workouts (no stored queue) and feeds the UI. The schema moves to Dexie v2 with optional fields only.

**Tech Stack:** React 19, TypeScript 7, Dexie 4 (+ dexie-react-hooks), Tailwind v4, Vitest 5 + fake-indexeddb, react-router 8 (HashRouter).

**Spec:** `docs/superpowers/specs/2026-12-29-strength-plan-queue-design.md`. Read it first. §5 (plan content) and §6 (suggestion rules) are the source of truth for every number below.

## Global Constraints

- £0: no new services. No new npm dependencies.
- **Never** use unique-direction cursors (`uniqueKeys`, `eachUniqueKey`, `'nextunique'`/`'prevunique'`). `src/test/safariIndexedDb.ts` makes them throw in every test.
- No personal details in code, docs or commits (public repo): no owner name, no health notes.
- Weights are stored in kg. Dumbbell plan exercises round suggestions to 2 kg, in kg, then display in the current unit. Barbell and machine exercises round to 2.5 kg, or to 5 lb in lb mode.
- Dumbbell weights are logged and suggested per dumbbell.
- Plan id `s1`. Key format `s1:b{block}-test` / `s1:b{block}-w{WW}-{A|B}` (WW two digits, 01–12). Slot id format `{T|A|B}.{label}` (e.g. `A.A1`, `B.C2`, `A.P`, `T.1`).
- Time sets: `reps = 1`, `durationSec` 1–3600 whole, `weightKg` as entered (default 0). Distance sets: `reps = 1`, `distanceM` 1–10000 whole, `weightKg` = load per hand.
- A plan session is **done** when a workout with its key has ≥1 set.
- Mobile-first UI using existing `ui.ts` helpers. Tap targets at least 44 px. Dark mode, kg/lb.
- Commits use the repo's local identity (already configured) and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Test command: `npx vitest run <path>`. Full check: `npm test` and `npm run build` (runs `tsc --noEmit`).

## Review Focus

1. **Upgrading a phone with real data.** Opening v2 over a v1 database must keep every workout, set and PR. *Test in Task 1.*
2. **A plan workout started then abandoned with no sets.** Home must say Continue and reopen the same workout, never create a second one for that key. *Test in Task 5.*
3. **Deleting a completed plan workout mid-block.** That session must become "next" again, even though later sessions are done. *Test in Task 2.*
4. **kg/lb display of suggestions.** Barbell suggestions must show clean 5 lb steps in lb mode. Dumbbells must be 2 kg steps converted, never 26.5 kg. *Test in Task 3.*
5. **An exercise the plan needs was renamed or deleted by the owner.** Starting a session must still work: missing exercises are recreated by name. *Test in Task 5.*

---

### Task 1: Schema v2, measures and parsing

**Files:**
- Modify: `src/db/db.ts`
- Modify: `src/lib/parse.ts`
- Test: `src/db/migration.test.ts` (create), `src/lib/parse.test.ts`

**Interfaces:**
- Produces (in `db.ts`):
  - `export type Measure = 'weight_reps' | 'time' | 'distance'`
  - `Exercise.measure?: Measure` (missing = `weight_reps`)
  - `Workout.planKey?: string`, `Workout.bodyweightKg?: number`
  - `WorkoutExercise.planSlot?: string`
  - `WorkoutSet.durationSec?: number`, `WorkoutSet.distanceM?: number`
  - `export const measureOf = (e: Pick<Exercise, 'measure'>): Measure`
- Produces (in `parse.ts`): `MAX_SECONDS = 3600`, `MAX_METRES = 10000`, `parseSeconds(text: string): number | null`, `parseMetres(text: string): number | null` (whole numbers from 1 up to the max).

- [ ] **Step 1: Write failing tests**

`migration.test.ts` opens a raw `new Dexie('migration-test')` with the exact v1 `stores` from today's `db.ts`. It adds 1 exercise, 1 workout (with notes), 1 link and 2 sets, then closes it. It then opens `new GymDatabase('migration-test')`:
- `it('keeps every v1 record when upgrading to v2')`: counts are 1/1/1/2, and the workout notes are unchanged.
- `it('can query the new planKey index after upgrade')`: `await db.workouts.where('planKey').equals('s1:b1-test').count()` is `0`. After `update(id, { planKey: 's1:b1-test' })` it is `1`.
- `it('does not run populate on an upgraded database')`: the exercise count stays 1 (no starter list added).

`parse.test.ts` additions: `parseSeconds('45') === 45`, `parseSeconds('0') === null`, `parseSeconds('3601') === null`, `parseSeconds('4.5') === null`. The same pattern applies to `parseMetres` with a 10000 limit.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/db/migration.test.ts src/lib/parse.test.ts`
Expected: FAIL (no `planKey` index; `parseSeconds` not exported).

- [ ] **Step 3: Implement**

Add `this.version(2).stores({ workouts: '++id, date, planKey' })`. Keep the v1 block. Dexie carries the other tables forward. No upgrade function is needed, because all new fields are optional. Add the interface fields with one-line doc comments, `measureOf`, and the two parsers.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/db/migration.test.ts src/lib/parse.test.ts` → PASS. Then `npm test` → all pass.

- [ ] **Step 5: Commit**

`git commit -m "feat: database v2 with plan, bodyweight, time and distance fields"`

---

### Task 2: Plan data, targets and queue (pure)

**Files:**
- Create: `src/plan/types.ts`, `src/plan/strengthPlan.ts`, `src/plan/targets.ts`, `src/plan/queue.ts`
- Test: `src/plan/targets.test.ts`, `src/plan/queue.test.ts`

**Interfaces:**
- Consumes: `Measure` (Task 1), `MuscleGroup` (`src/lib/exercises.ts`).
- Produces (`types.ts`):
  ```ts
  export type SessionCode = 'T' | 'A' | 'B'
  export type SlotRole = 'test' | 'power' | 'main' | 'secondary' | 'accessory'
  export interface PlanExerciseDef {
    name: string; muscleGroup: MuscleGroup; measure: Measure; stepKg: 2 | 2.5
    alternatives: readonly string[]
    /** Weighted pull-up: maxes and suggestions use bodyweight + added weight. */
    bodyweightLoaded?: true
  }
  export interface PlanSlotDef { id: string; pairLabel: string; exercise: string; role: SlotRole }
  export interface PlanSession { key: string; block: number; week: number; code: SessionCode } // week 0 = test
  export interface Target { text: string; sets: number; reps?: number; distanceM?: number; pct?: number; kind: 'normal' | 'deload' | 'test' }
  export interface PlanWorkoutRef { id: number; planKey: string; hasSets: boolean }
  export interface PlanState { block: number; doneCount: number; totalCount: number; next: PlanSession; startedWorkoutId?: number; blockComplete: boolean }
  ```
- Produces (`strengthPlan.ts`): `PLAN_ID = 's1'`. `PLAN_EXERCISES: Record<string, PlanExerciseDef>`, keyed by exact name, covering every exercise **and alternative** in spec §5's table. Alternatives that aren't base exercises get `alternatives: []`; their group and measure follow the table row they're in; `stepKg` is 2 for names containing "DB" or "Dumbbell", otherwise 2.5. `SESSION_SLOTS: Record<SessionCode, readonly PlanSlotDef[]>` holds the spec §5 orders: T = `T.1` Back Squat, `T.2` Weighted Pull-up, `T.3` Trap-bar Deadlift, `T.4` Overhead Press (pairLabel `''`); A = `A.P` (pairLabel `''`) Box Jump, `A.A1`, `A.A2`, `A.B1`, `A.B2`, `A.C`; B = `B.P`, `B.A1`, `B.A2`, `B.B1`, `B.B2`, `B.C1`, `B.C2`. `GENERAL_NOTES: readonly string[]` holds the five spec §5 "every session" notes. Step sizes: DB Bench, Single-leg RDL, Bulgarian Split Squat and Chest-supported DB Row are `2`; everything else is `2.5`. Box Jump, Rotational Med-ball Throw and Cable Pallof Press are `weight_reps` (logged at 0 kg where bodyweight). Farmer's Carry is `distance`; Dead Hang is `time`.
- Produces (`targets.ts`): `targetFor(slot: PlanSlotDef, week: number): Target`. For `week === 0` or `slot.role === 'test'` it returns the test target.
- Produces (`queue.ts`):
  - `planKey(s: Omit<PlanSession, 'key'>): string`, `parsePlanKey(key: string): PlanSession | null`
  - `sessionsForBlock(block: number): PlanSession[]` (block 1 = test + 24, otherwise 24; order test, w1A, w1B, … w12B)
  - `sessionTitle(s: PlanSession): string` (`'Strength test'` | `'Week 3 · Session A'`), `sessionShortTitle(s): string` (`'Strength test'` | `'Week 3 · A'`), `planSessionLabel(key: string): string` (`'Block 1 · Week 3 · Session A'`, `'Block 1 · Strength test'`; `''` if unparseable)
  - `derivePlanState(workouts: readonly PlanWorkoutRef[]): PlanState`
  - `PLAN_KEY_PATTERN: RegExp`, `PLAN_SLOT_PATTERN: RegExp` (used by backup validation in Task 8)

**Main-lift weeks** (encode as a table; text format is the builder's, but must include sets×reps, `~NN%` and `RIR …`):
`[w1 4×5 .75 '3'], [w2 4×4 .78 '2–3'], [w3 4×4 .80 '2'], [w4 5×3 .83 '2'], [w5 5×3 .85 '1–2'], [w6 3×3 .70 '4+' deload], [w7 4×4 .80 '2'], [w8 4×4 .82 '2'], [w9 5×3 .85 '1–2'], [w10 5×3 .87 '1–2'], [w11 4×2–3 .90 '1']`. Week 12 for main slots is a test target. The Trap-bar Deadlift slot appends the spec's "3 reps is fine…" note in non-test weeks.
**Secondary:** weeks 1–5 and 7–11 are 3×5 (`reps 5`); weeks 6 and 12 are 2×5 deload. Single-leg exercises (Single-leg RDL, Bulgarian Split Squat) add "reps per leg, weaker leg first".
**Power and accessory:** normal weeks use the spec §5 fixed prescriptions. Deload weeks (6, 12) are power 2×3 and accessories 2 sets. Carry target `distanceM: 30`, text "3 × 30–40 m". Hang target text "3 × max hold".
**`Target.reps`** = the first number in the reps range (4×2–3 → 2; Pallof 8–10 → 8). It is absent for the hang, the carry and test targets.

**`derivePlanState` algorithm** (not determined by signatures):
```
block = max block over parseable keys with plan id s1 (1 if none)
sessions = sessionsForBlock(block); done = keys in this block with hasSets
if every session done → blockComplete: true, doneCount = totalCount, next = sessionsForBlock(block+1)[0]
else next = first session not done (queue order); doneCount = done.size
startedWorkoutId = id of a workout whose planKey === next.key and !hasSets (if any)
```

- [ ] **Step 1: Write failing tests**

`targets.test.ts`:
- `it('week 1 main lift is 4×5 at 75% with 3 in reserve')`: `targetFor(A.A1, 1)` → `{ sets: 4, reps: 5, pct: 0.75, kind: 'normal' }`, and the text contains `'4 × 5'`, `'75%'` and `'3'`.
- `it('week 6 is a deload for every role')`: main `kind 'deload'` pct 0.7 sets 3; secondary sets 2; `A.P` sets 2 reps 3; `B.C2` sets 2.
- `it('week 12 retests main lifts and deloads the rest')`: `A.A1` and `B.A2` give `kind 'test'`; `A.B1` gives `kind 'deload'`, sets 2.
- `it('week 11 main lift uses the lower end of 2–3 reps')`: reps 2, pct 0.9.
- `it('the test session targets a heavy single or rep max')`: `targetFor(T.1, 0).kind === 'test'`.
- `it('every slot exercise and alternative is defined')`: each slot's exercise and each alternative name exists in `PLAN_EXERCISES`.

`queue.test.ts`:
- `it('formats and parses keys')`: `planKey({block:1, week:3, code:'A'}) === 's1:b1-w03-A'`; `planKey({block:2, week:0, code:'T'}) === 's1:b2-test'`; `parsePlanKey('s1:b1-w13-A') === null`; `parsePlanKey('junk') === null`.
- `it('block 1 has the test then 24 sessions; later blocks have 24')`: lengths 25 and 24; `sessionsForBlock(1)[1].key === 's1:b1-w01-A'`; `sessionsForBlock(2)[0].key === 's1:b2-w01-A'`.
- `it('starts at the strength test')`: `derivePlanState([]).next.key === 's1:b1-test'`, doneCount 0, totalCount 25.
- `it('a workout with no sets is started, not done')`: `[{id:7, planKey:'s1:b1-test', hasSets:false}]` → next is the test, `startedWorkoutId` 7.
- `it('a deleted earlier session becomes next again')`: the test, w1A and w1B have sets, except w1A is missing → next `s1:b1-w01-A`, doneCount 2. *(Review Focus 3)*
- `it('offers the next block when every session is done')`: all 25 keys have sets → `blockComplete: true`, next `s1:b2-w01-A`.
- `it('titles sessions')`: `sessionShortTitle(parsePlanKey('s1:b1-w03-B')!) === 'Week 3 · B'`; `planSessionLabel('s1:b1-test') === 'Block 1 · Strength test'`.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/plan` → FAIL (modules missing).

- [ ] **Step 3: Implement the four files to the interfaces above.**

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/plan` → PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat: strength plan data, weekly targets and queue order"`

---

### Task 3: Suggestion maths (pure)

**Files:**
- Create: `src/plan/suggest.ts`
- Test: `src/plan/suggest.test.ts`

**Interfaces:**
- Consumes: `SetLike`, `estimateOneRepMax` (`src/lib/calc.ts`); `WeightUnit`, `LB_PER_KG`, `formatWeight` (`src/lib/units.ts`).
- Produces:
  ```ts
  export interface Suggestion { weightKg: number | null; text: string }
  export const RIR_ONLY_TEXT = 'Choose by reps in reserve'
  export const FIRST_TIME_TEXT = 'Pick a weight you could do 3 more reps with'
  export function roundSuggestion(kg: number, stepKg: 2 | 2.5, unit: WeightUnit, mode?: 'nearest' | 'up'): number
  export function testedMaxKg(sets: readonly SetLike[], bodyweightKg: number | null, bodyweightLoaded: boolean): number | null
  export function mainLiftSuggestion(i: { pct: number; maxKg: number | null; bodyweightKg: number | null; bodyweightLoaded: boolean; stepKg: 2 | 2.5; unit: WeightUnit }): Suggestion
  export function sourceWeek(week: number): number
  export function secondarySuggestion(i: { week: number; sourceSets: readonly SetLike[] | null; exactSource: boolean; sourceTargetReps: number; stepKg: 2 | 2.5; unit: WeightUnit }): Suggestion
  ```

**Rules** (spec §6):
- `roundSuggestion`: step 2 → round kg to a multiple of 2. Step 2.5 in kg → multiple of 2.5. Step 2.5 in lb → convert, round the lb value to a multiple of 5, convert back. `mode 'up'` uses ceil.
- `testedMaxKg`: best `estimateOneRepMax` over sets. If `bodyweightLoaded`, each set's load is `bodyweightKg + weightKg`; if bodyweight is null, return null. Return null for no sets.
- `mainLiftSuggestion`: maxKg null → `{ weightKg: null, text: RIR_ONLY_TEXT }`. Not bodyweight-loaded → `roundSuggestion(pct * maxKg)`. Bodyweight-loaded: `added = pct * maxKg - bodyweightKg`. If `added <= 0`, return `{ weightKg: 0, text: 'Bodyweight' }`; otherwise `{ weightKg: round(added), text: '+' + formatWeight(...) }`. Text otherwise is `'~' + formatWeight(weightKg, unit)`.
- `sourceWeek`: 6→5, 7→4, 12→11, otherwise week − 1.
- `secondarySuggestion`:
  ```
  if week === 1 or sourceSets is null/empty → { null, FIRST_TIME_TEXT }
  top = heaviest weight in sourceSets
  deload = week === 6 || week === 12
  if deload → round(top * 0.7, nearest)
  else if week === 7 or !exactSource → top (hold)
  else if every set reps >= sourceTargetReps → max(round(top * 1.025, 'up'), top + one step in kg*)
  else → top
  ```
  *One step: for 2.5 kg steps in lb mode, the next 5 lb multiple above `top`.

- [ ] **Step 1: Write failing tests** (in kg unless stated)
- `it('rounds dumbbells to 2 kg, never 26.5')`: `roundSuggestion(26.5, 2, 'kg', 'up') === 28`; `roundSuggestion(24.6, 2, 'kg') === 24`. *(Review Focus 4)*
- `it('rounds barbell to 5 lb in lb mode')`: `kgToDisplay(roundSuggestion(80, 2.5, 'lb'), 'lb') === 175`. *(Review Focus 4)*
- `it('suggests % of tested max')`: pct 0.8, max 100 → `{ weightKg: 80, text: '~80 kg' }`.
- `it('pull-up uses total load')`: bw 80, sets `[{weightKg: 20, reps: 1}]` → `testedMaxKg` 100. Then pct 0.85, bw 80 → `{ weightKg: 5, text: '+5 kg' }`. Pct 0.7 → `{ weightKg: 0, text: 'Bodyweight' }`.
- `it('pull-up without bodyweight has no max')`: `testedMaxKg([{weightKg: 20, reps: 3}], null, true) === null`.
- `it('no max means RIR guidance only')`: text `RIR_ONLY_TEXT`, weightKg null.
- `it('secondary adds 2.5% rounded up to the dumbbell step when every rep was hit')`: week 3, sets `[24×5, 24×5, 24×5]`, step 2 → 26.
- `it('secondary holds after a missed rep')`: `[24×5, 24×5, 24×4]` → 24.
- `it('deload is 70% of the source week')`: week 6, top 24, step 2 → 16 (16.8 rounds to the nearest multiple of 2 = 16).
- `it('week 7 returns to the week-4 weight')`: week 7, sets `[22×5 ×3]` → 22.
- `it('first week asks for a 3-in-reserve weight')`: week 1 → `FIRST_TIME_TEXT`.

- [ ] **Step 2: Run to verify fail**: `npx vitest run src/plan/suggest.test.ts` → FAIL.
- [ ] **Step 3: Implement `suggest.ts`.**
- [ ] **Step 4: Run**: `npx vitest run src/plan/suggest.test.ts` → PASS.
- [ ] **Step 5: Commit**: `git commit -m "feat: suggested weights from tested maxes and weekly progression"`

---

### Task 4: Time and distance sets in the data layer

**Files:**
- Modify: `src/db/repo.ts` (`addSet`, `repeatLastSet`, `updateSet`, `exerciseHistory`, `getPrMap`)
- Modify: `src/lib/prs.ts` (`HistorySet`), `src/lib/prefill.ts`
- Test: `src/db/repo.test.ts`, `src/lib/prefill.test.ts`

**Interfaces:**
- Produces:
  - `addSet(workoutId, exerciseId, weightKg, reps, extra?: { durationSec?: number; distanceM?: number }): Promise<number>`
  - `updateSet(id, changes: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'>>)`
  - `HistorySet` gains `durationSec?: number; distanceM?: number`. `exerciseHistory` fills them.
  - `prefillForSet` returns `{ weightKg, reps, durationSec?, distanceM? } | null`, copying those fields from the source set. Same rule order as today.
  - `getPrMap(exerciseIds)` skips exercises whose `measureOf` is not `weight_reps`.

- [ ] **Step 1: Write failing tests**
- `it('stores seconds on a time set and repeats it')`: `addSet(w, hang, 0, 1, { durationSec: 45 })`, then `repeatLastSet` → both sets have `durationSec` 45.
- `it('stores metres and load on a distance set')`: the carry has weightKg 32, `distanceM` 40.
- `it('gives no PRs for time or distance exercises')`: two workouts of the hang (30 s, then 60 s) → `getPrMap([hang])` is empty.
- `prefill.test.ts`: `it('carries seconds and metres from the source set')`.

- [ ] **Step 2: Run to verify fail**: `npx vitest run src/db/repo.test.ts src/lib/prefill.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Exercises with a `measure` are created in tests via `db.exercises.add({ name: 'Dead Hang', measure: 'time', createdAt })`.
- [ ] **Step 4: Run**: same command → PASS. Then `npm test` → all pass.
- [ ] **Step 5: Commit**: `git commit -m "feat: time and distance sets"`

---

### Task 5: Plan database layer

**Files:**
- Create: `src/db/plan.ts`
- Modify: `src/db/repo.ts` (`updateWorkout` accepts `bodyweightKg`)
- Test: `src/db/plan.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  ```ts
  export interface PlanLine { slotId: string; pairLabel: string; name: string; target: string; suggestion?: string }
  export interface PlanOverview { state: PlanState; title: string; shortTitle: string; lines: PlanLine[] }
  export interface SlotInfo { slotId: string; pairLabel: string; target: string; suggestion?: string; alternatives: Array<{ id: number; name: string }>; canSwap: boolean }
  export interface PlanWorkoutInfo { session: PlanSession; title: string; notes: readonly string[]; askBodyweight: boolean; bySlotExercise: Map<number, SlotInfo> } // keyed by exerciseId
  export interface EntryPrefill { weightKg: number; reps: number; durationSec?: number; distanceM?: number }

  export async function ensurePlanExercises(): Promise<Map<string, number>>           // lower-cased name → id
  export async function startPlanSession(key: string, date?: string): Promise<number> // workout id
  export async function getPlanOverview(unit: WeightUnit): Promise<PlanOverview>
  export async function getPlanWorkoutInfo(workoutId: number, unit: WeightUnit): Promise<PlanWorkoutInfo | null>
  export async function swapPlanExercise(workoutId: number, slotId: string, exerciseId: number): Promise<void>
  export async function getEntryPrefill(workoutId: number, exerciseId: number): Promise<EntryPrefill | null>
  export async function latestBodyweightKg(): Promise<number | null>
  ```

**Behaviour:**
- `ensurePlanExercises`: for every `PLAN_EXERCISES` entry, match an existing exercise by case-insensitive name. If none matches, create it with the group and measure. If one matches but has no `measure` and the plan's measure isn't `weight_reps`, set it.
- `startPlanSession(key)`: if a workout with that `planKey` exists, return its id (idempotent). Otherwise, in one transaction, create the workout (`date`, default `todayISO()`, plus `planKey`) and one `workoutExercises` row per slot, in slot order, with `planSlot` and `position`. **Carry-forward:** each slot's exercise is whatever exercise filled that slot id in the most recent earlier plan workout that has it (latest date, then id). Otherwise it's the slot's default. Throws on an unparseable key.
- Plan workouts are read with `db.workouts.where('planKey').startsWith('s1:')`; "has sets" comes from counting sets per workout id. No unique cursors.
- **Tested max** (main slots), for exercise E in block N: N = 1 uses the sets of E in workout `s1:b1-test`; N > 1 uses the sets of E in `s1:b{N-1}-w12-A` plus `-w12-B`. The result is `testedMaxKg(sets, latestBodyweightKg(), def.bodyweightLoaded)`. If null, fall back to the best of the same calculation over E's sets in non-sample workouts dated within the last 56 days. If that's also null, it's RIR-only.
- **Secondary source:** the session for `sourceWeek(week)` with the same code in the same block. Use its sets of the exercise currently in the slot (`exactSource: true`). If it has none, use the most recent earlier plan workout in queue order (same slot id, same exercise) that has sets (`exactSource: false`). `sourceTargetReps` = `targetFor(slot, sourceWeek).reps ?? 5`.
- Power, accessory and test slots have no suggestion. Lines show the target only.
- `getPlanOverview`: `derivePlanState` over all plan workouts, then lines for `state.next`. Each line uses the exercise that would fill the slot (same carry-forward rule) and its suggestion. `suggestion` is omitted when there is none.
- `getPlanWorkoutInfo`: null unless the workout has a parseable `planKey`. One `SlotInfo` per link with `planSlot`. `canSwap` = that exercise has 0 sets in this workout. `alternatives` = the slot's default exercise plus its alternatives, minus the current exercise. `askBodyweight` = test session or week 12.
- `swapPlanExercise`: throws if the current slot exercise has sets in this workout, or if the target exercise is already in the workout. Otherwise it changes that link's `exerciseId` in place.
- `getEntryPrefill(workoutId, exerciseId)`: for a non-plan workout, or a link without `planSlot`, it is the existing prefill. In a plan slot with **no sets yet today**: weight = the slot suggestion's `weightKg` if not null, otherwise the existing prefill's weight. Reps = target reps if present, otherwise the existing prefill's reps; `distanceM` = target distance for the carry. **Later sets:** weight, `durationSec` and `distanceM` from today's previous set of that exercise; reps = target reps if present, otherwise the previous set's reps.
- `latestBodyweightKg`: `bodyweightKg` of the most recent workout (date, then id) that has one.

- [ ] **Step 1: Write failing tests** (fresh DB per test, like `repo.test.ts`)
- `it('starting a session creates the workout with its exercises in order')`: `startPlanSession('s1:b1-w01-A')` → links positions 0–5, the first `planSlot` is `'A.P'`, and the exercise names are in spec order.
- `it('starting twice returns the same workout')`: same id, workout count 1. *(Review Focus 2)*
- `it('recreates a plan exercise the owner deleted')`: `deleteExercise(id of 'Back Squat')`, then `startPlanSession('s1:b1-test')` → the link for `T.1` points at an exercise named Back Squat. *(Review Focus 5)*
- `it('overview starts at the strength test with no suggestions')`: title `'Strength test'`, 4 lines, none with a `suggestion`.
- `it('logging the test moves the queue and drives week 1 weights')`: start the test and log Back Squat 100×1. Overview → `shortTitle 'Week 1 · A'`, doneCount 1, and the `A.A1` line suggestion is `'~75 kg'`.
- `it('pull-up suggestion uses bodyweight from the test')`: test workout `bodyweightKg` 80, pull-up 20×1. The week 1 A2 line reads `'Bodyweight'` (0.75×100 − 80 = −5 → bodyweight).
- `it('block 2 uses week-12 retests as maxes')`: insert workouts for all 25 block-1 keys with one set each; the w12-A squat set is 120×1. Overview `blockComplete`; then `startPlanSession('s1:b2-w01-A')` → the A.A1 suggestion is `'~90 kg'`.
- `it('a swap carries into the next session of that type')`: start w1A, swap `A.A2` to Lat Pulldown, log a set. Start w2A → the `A.A2` link is Lat Pulldown.
- `it('cannot swap once a set is logged')`: rejects.
- `it('first set prefills the suggestion and target reps; later sets copy today')`: after the test (squat 100×1), w1A squat prefill is `{weightKg: 75, reps: 5}`. After logging 77.5×5, prefill is `{weightKg: 77.5, reps: 5}`.

- [ ] **Step 2: Run to verify fail**: `npx vitest run src/db/plan.test.ts` → FAIL.
- [ ] **Step 3: Implement `plan.ts`** and extend `updateWorkout`'s `changes` to include `bodyweightKg`.
- [ ] **Step 4: Run**: `npx vitest run src/db/plan.test.ts` → PASS. `npm test` → all pass.
- [ ] **Step 5: Commit**: `git commit -m "feat: plan sessions, queue state and suggestions from the database"`

---

### Task 6: Logging screens: measures and plan prefill

**Files:**
- Modify: `src/components/SetEntry.tsx`, `src/components/SetRow.tsx`, `src/lib/history.ts` (`compactSets`)
- Test: `src/lib/history.test.ts`

**Interfaces:**
- Consumes: `getEntryPrefill` (Task 5), `addSet`/`updateSet` extras (Task 4), `parseSeconds`/`parseMetres` (Task 1), `measureOf`.
- Produces: `SetEntry` props gain `measure: Measure`. `SetRow` props gain `measure: Measure`. `compactSets(sets: readonly (SetLike & { durationSec?: number; distanceM?: number })[], unit)`.

**Behaviour:** `SetEntry` uses `getEntryPrefill` in place of `getPrefill`.
- **Time:** one field, "Seconds". It saves `addSet(w, e, 0, 1, { durationSec })`.
- **Distance:** fields "Weight (per hand)" and "Metres". It saves `addSet(w, e, kg, 1, { distanceM })`.
- **Weight × reps:** unchanged.
- Repeat shows `45 s` / `40 m · 32 kg`.
- `SetRow` shows and edits by the same rules. No e1RM text for time and distance sets.
- `compactSets`: time is `45s, 50s`; distance is `40m×32, 40m×32 kg`; weight × reps is unchanged.

- [ ] **Step 1: Failing test**: `it('compacts time and distance sets')`, using the two formats above.
- [ ] **Step 2: Run**: `npx vitest run src/lib/history.test.ts` → FAIL.
- [ ] **Step 3: Implement** the components and `compactSets`. `ExerciseCard` passes `measureOf(exercise)` down. For time and distance cards, the volume detail is hidden.
- [ ] **Step 4: Run**: `npm test` and `npm run build` → pass.
- [ ] **Step 5: Commit**: `git commit -m "feat: log seconds and metres; plan-aware set prefill"`

---

### Task 7: Plan screens: Home card, workout page, Settings

**Files:**
- Create: `src/components/NextWorkoutCard.tsx`
- Modify: `src/pages/HomePage.tsx`, `src/pages/WorkoutPage.tsx`, `src/components/ExerciseCard.tsx`, `src/pages/SettingsPage.tsx`

**Interfaces:**
- Consumes: `getPlanOverview`, `startPlanSession`, `getPlanWorkoutInfo`, `swapPlanExercise`, `updateWorkout` (Task 5).
- Produces: `ExerciseCard` prop `plan?: SlotInfo`.

**Behaviour** (spec §8, including its text sketch):
- **Home** puts `NextWorkoutCard` first:
  - Heading "Next workout", then `title`, then "Block N · d of t done", then the lines (pair label, name, target, suggestion).
  - Primary button **Start {shortTitle}**, or **Continue {shortTitle}** when `state.startedWorkoutId` is set. Either calls `startPlanSession(state.next.key)` and navigates to `/workout/{id}` **without** `isNew` (no exercise picker).
  - When `blockComplete`: "Block N complete" and **Start block N+1**.
  - The old primary "Start workout" becomes a secondary button: "Log a workout outside the plan".
- **Workout page** (when `getPlanWorkoutInfo` returns info):
  - The header subtitle is the session title.
  - A collapsible "Session notes" (`<details>`) lists `notes`.
  - A Bodyweight field (kg/lb, saved on blur via `updateWorkout`) appears when `askBodyweight` and editing.
  - Each `ExerciseCard` gets `plan`: the pair label before the name, then a target line, then the suggestion. A "Swap" button appears when `canSwap` and editing; it opens a list of `alternatives` and calls `swapPlanExercise`, with errors shown as toasts.
- **Settings:** a "Strength plan" card shows "Block N · Week W · d of t done" (or "Not started — start it from Home").

- [ ] **Step 1: Build the screens** to the behaviour above.
- [ ] **Step 2: Run**: `npm test` and `npm run build` → pass.
- [ ] **Step 3: Verify in the browser pane.** Run `preview_start` `gym-tracker`. Use the desktop viewport. Steps:
  1. A fresh DB shows the "Strength test" card.
  2. Start it, log squat 100×1, return Home → "Week 1 · A" shows "~75 kg" on A1.
  3. Start it: no picker, 6 exercises, targets visible, swap works before any set is logged.
  4. Settings shows the plan line.
  
  Patch `IDBIndex/IDBObjectStore.prototype.openCursor/openKeyCursor` to throw on unique directions (as done for the earlier Safari fix) and re-check Home → no error.
- [ ] **Step 4: Commit**: `git commit -m "feat: next-workout card, plan targets on the workout page, plan status in Settings"`

---

### Task 8: History, Progress and backups

**Files:**
- Modify: `src/lib/history.ts` (`WorkoutSummary.planLabel?`), `src/components/WorkoutListItem.tsx`, `src/lib/progress.ts`, `src/pages/ProgressPage.tsx`, `src/pages/ExerciseProgressPage.tsx`, `src/lib/backup.ts`
- Test: `src/lib/history.test.ts`, `src/lib/progress.test.ts`, `src/lib/backup.test.ts`, `src/db/backup.test.ts`

**Interfaces:**
- Produces:
  - `Metric` gains `'seconds' | 'metres'`. `SessionPoint` gains `bestSeconds: number` and `bestMetres: number` (0 if none).
  - `BACKUP_VERSION = 2`.
  - `CSV_HEADER` appends `'plan_session', 'seconds', 'metres', 'bodyweight_kg'`.

**Behaviour:**
- **History rows** show `sessionShortTitle` beside the date for plan workouts.
- **Progress:** for time and distance exercises, the overview row shows "Best 62 s" / "Best 40 m". The detail page shows one chart (seconds or metres per session) and hides the weight metrics and records.
- **Backup:** `parseBackup` accepts versions 1–2 and validates:
  - `measure` is in the enum.
  - `planKey` matches `PLAN_KEY_PATTERN`, with no duplicate planKey across workouts.
  - `bodyweightKg` is 20–300.
  - `planSlot` matches `PLAN_SLOT_PATTERN`.
  - `durationSec` is 1–3600 whole; `distanceM` is 1–10000 whole.
  
  It keeps those fields on the parsed records.
- **CSV:** `plan_session` = `planSessionLabel(key)` or `''`. `seconds` / `metres` are filled or `''`. `bodyweight_kg` comes from the workout or `''`. `est_1rm_kg` is `''` for time and distance sets.

- [ ] **Step 1: Write failing tests**
- `backup.test.ts`:
  - `it('round-trips plan, bodyweight, time and distance fields')`
  - `it('restores a version 1 backup unchanged')` (existing v1 fixture still parses; no plan fields)
  - `it('rejects a duplicate planKey')`
  - `it('rejects a 0-second hang')`
- `db/backup.test.ts`: `it('replaceAllData keeps the planKey index usable')`.
- `progress.test.ts`: `it('tracks best seconds per session')`.
- `history.test.ts`: `it('labels plan workouts')`.
- CSV: `it('adds plan, seconds, metres and bodyweight columns')` with exact header order.
- [ ] **Step 2: Run**: `npx vitest run src/lib src/db/backup.test.ts` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run**: `npm test` and `npm run build` → pass.
- [ ] **Step 5: Commit**: `git commit -m "feat: plan labels in history, hang and carry progress, backup v2"`

---

### Task 9: Ship

- [ ] **Step 1:** `npm test` and `npm run build` → all pass. Run the browser pane check from Task 7 Step 3 again on `npm run preview` (config "gym-tracker-preview", port 4173). Confirm the service worker still installs.
- [ ] **Step 2:** Update `README.md`: a short "Strength plan" section (what Home shows, the test session first, the queue waits, swaps, after week 12). Commit `docs: strength plan in README`.
- [ ] **Step 3:** `git push` to `main`. Wait for the "Deploy to GitHub Pages" run on the public API (`https://api.github.com/repos/MattWattsWork/gym-tracker/actions/runs?head_sha=<sha>`) to complete with success. Then confirm the live `index.html` references the same `assets/index-*.js` as local `dist/`.
- [ ] **Step 4:** Tell the owner to close and reopen the home-screen app twice to pick up the update. The first card will be "Strength test".
