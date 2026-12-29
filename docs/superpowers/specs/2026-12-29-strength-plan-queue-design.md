# Strength plan queue — design

Date: 2026-12-29. Status: awaiting approval.

## 1. Intent

The owner is starting a 12-week strength block: two full-body sessions a week (Session A and Session B, alternating), built to fit around Brazilian jiu-jitsu (BJJ). Today the app only offers a blank "Start workout", so each session would be rebuilt by hand in the gym, with that week's targets looked up in a separate document.

He wants the plan **inside the app as a queue**: open the app, see the next workout to do, with its exercises and this week's targets. Logging it records the date it was done and moves the next workout up. Workouts are **not tied to weekdays**: he trains about twice a week, whenever suits.

Before week 1 he wants a **test session** that measures a one-rep max on each main lift. The app then works out his training weights from those results.

Success: he can open the app at the gym, tap one button and have the whole session ready to log, with the target and a suggested weight next to every exercise. Logging is no slower than it is today.

## 2. Goals

1. The plan is built in: 1 test session, then weeks 1–12 × Session A/B (25 workouts in block 1).
2. Home shows the next unfinished workout: label ("Week 3 · Session A"), progress in the block, and each exercise with its target and suggested weight.
3. One tap starts it: a workout dated today, with all its exercises already added in order, linked to that plan session.
4. A plan session counts as **done once its workout has at least one set**. Its date is the workout's date, which can be edited as now. Home then shows the next session.
5. The queue waits. Missed weeks don't matter, and nothing is tied to the calendar.
6. Suggested weights come from the test results (main lifts) and from last week's results (secondary lifts). Rules in §6.
7. New measures: **time** (seconds) for the dead hang and **distance** (metres, plus weight) for the farmer's carry. Jumps and throws log reps, at 0 kg if bodyweight.
8. After week 12, Home offers to start the next block. Block 2 onwards has no separate test session: the week-12 retest sets the maxes.
9. Everything new is stored in IndexedDB and included in JSON backups (and CSV export).

## 3. Non-goals (v1)

- **An in-app plan editor.** The plan lives in one code file (`src/plan/strengthPlan.ts`). Changing it is a code change and a redeploy.
- Reps in reserve (RIR) per set, left/right sides per set, or structured sleep, BJJ and how-you-felt fields. The existing workout notes cover these; the plan's targets still *show* the RIR guidance.
- Automatic deload flags or "missed target twice" warnings.
- Skipping a session, reordering sessions, or scheduling to weekdays. Reminders or notifications.
- Changing how sample data, history or charts work for ordinary weight × reps exercises.

## 4. Anti-goals (a failure even if it technically works)

- Logging a set takes more taps than it does now.
- An upgrade loses or corrupts existing workouts. The Dexie schema change must keep all existing data.
- Confidently wrong weights: a suggestion must never be built from bad data, such as a missing max or a misread test. Without the data needed, show the RIR guidance only.
- Any query using unique-direction cursors (`uniqueKeys`, `eachUniqueKey`, etc.). They break Safari; see `src/test/safariIndexedDb.ts`.
- Personal details in the public repo. The owner's name and health notes from his plan document must not appear in code, docs or commits. The repo is public (GitHub Pages, £0).

## 5. The plan content

Source: the owner's plan document (kept outside the repo). Encode it as data in `src/plan/strengthPlan.ts`.

**Exercises** (matched to existing exercises by case-insensitive name, created if missing, with these names and muscle groups):

| Plan exercise | App exercise name | Group | Measure | Alternative(s) |
|---|---|---|---|---|
| Box jump (or broad jump) | Box Jump | Legs | reps | Broad Jump |
| Back squat | Back Squat (exists) | Legs | weight×reps | Hack Squat, Leg Press |
| Weighted pull-up | Weighted Pull-up | Back | weight×reps (added weight) | Lat Pulldown |
| Neutral-grip DB bench press | Neutral-grip DB Bench Press | Chest | weight×reps | Chest Press Machine |
| Single-leg RDL (DB) | Single-leg RDL | Legs | weight×reps | – |
| Farmer's carry | Farmer's Carry | Other | distance + weight | – |
| Rotational med-ball throw | Rotational Med-ball Throw | Core | reps | Cable Rotational Punch |
| Trap-bar deadlift | Trap-bar Deadlift | Legs | weight×reps | – |
| Overhead press | Overhead Press (exists) | Shoulders | weight×reps | Shoulder Press Machine |
| Bulgarian split squat | Bulgarian Split Squat (exists) | Legs | weight×reps | Single-leg Leg Press |
| Chest-supported DB row | Chest-supported DB Row | Back | weight×reps | Chest-supported Row Machine, Seated Cable Row |
| Dead hang | Dead Hang | Back | time | – |
| Cable Pallof press | Cable Pallof Press | Core | weight×reps | Band Pallof Press |

**Session A order:** Box Jump; A1 Back Squat; A2 Weighted Pull-up; B1 Neutral-grip DB Bench Press; B2 Single-leg RDL; C Farmer's Carry.
**Session B order:** Rotational Med-ball Throw; A1 Trap-bar Deadlift; A2 Overhead Press; B1 Bulgarian Split Squat; B2 Chest-supported DB Row; C1 Dead Hang; C2 Cable Pallof Press.
Pair labels (A1/A2…) are shown with each exercise.

**Test session (block 1 only, before week 1):** Back Squat, Weighted Pull-up, Trap-bar Deadlift, Overhead Press, in that order. Target text: "Work up to a heavy single, or a rep max of 5 or fewer. Long rests." The app turns either into an estimated max with Epley (existing `estimateOneRepMax`). It also asks for bodyweight on this session (needed for the pull-up; see §6).

**Targets per week** (shown as text; structured fields drive suggestions):

- **Main lifts** (Back Squat, Weighted Pull-up, Trap-bar Deadlift, Overhead Press):
  W1 4×5 ~75% RIR 3 · W2 4×4 ~78% RIR 2–3 · W3 4×4 ~80% RIR 2 · W4 5×3 ~83% RIR 2 · W5 5×3 ~85% RIR 1–2 · **W6 deload** 3×3 ~70% RIR 4+ · W7 4×4 ~80% RIR 2 · W8 4×4 ~82% RIR 2 · W9 5×3 ~85% RIR 1–2 · W10 5×3 ~87% RIR 1–2 · W11 4×2–3 ~90% RIR 1 · **W12 retest**: Session A retests Back Squat and Weighted Pull-up, Session B retests Trap-bar Deadlift and Overhead Press, each as "heavy rep max, 5 reps or fewer", and the rest of that session uses deload volume. Trap-bar note: "3 reps is fine where 4–5 are listed if form slows."
- **Secondary lifts** (DB Bench, Single-leg RDL, Bulgarian Split Squat, Chest-supported Row): W1–5 3×5; W6 2×5 deload; W7–11 3×5; W12 2×5 deload. Single-leg exercises: "reps per leg, weaker leg first".
- **Fixed** (all non-deload weeks): Box Jump 3×3; Med-ball Throw 3×3 each side; Farmer's Carry 3 × 30–40 m; Dead Hang 3 × max hold; Pallof Press 3 × 8–10 each side, 2 s hold. **Deload weeks (6, 12):** power work 2×3, accessories 2 sets.
- **Every session, general notes** (shown once at the top of the workout): warm-up 10 min plus 2–4 ramp-up sets; move fast; pairs alternate with ~90 s rest; short on time, drop sets not weight; finish with box breathing.

## 6. Suggested weights

Shown as "~80 kg" next to the target, rounded to the unit's step (2.5 kg / 5 lb; existing `weightStep`). It also pre-fills the **first** set's weight field (and target reps) for that exercise in a plan workout. Later sets in a plan workout copy **today's previous set** of that exercise (weight), with the plan's target reps. They do not use the last session's set N, which belongs to a different week and load. *(Builder's call, settled in review.)* Workouts outside the plan keep today's prefill.

**Main lifts — `suggested = %1RM × tested max`.**
- *Tested max* for a block = the best Epley estimate from that lift's sets in the block's test workout. For block 1 that's the test session; for block N+1 it's block N's week-12 retest session. It stays fixed for the whole block (not the rolling all-time best).
- No tested max for that lift (skipped, or swapped to an alternative)? Fall back to the best estimate from the last 8 weeks of that exercise's history. If there's none, show the RIR guidance only.
- **Weighted pull-up** is computed on total load: max = Epley(bodyweight + added kg, reps); suggested added weight = % × max − bodyweight. If that's ≤ 0, show "Bodyweight". Bodyweight is stored on the test or retest workout (`workouts.bodyweightKg`). The latest one recorded is used. If none is known, show RIR guidance only for the pull-up.
- A swapped-in alternative for a main lift gets no %-based suggestion, only the RIR guidance (or the 8-week history fallback if it has history).

**Secondary lifts — progress from last week, in the same block:**
- W1 and the first time an exercise appears: no suggestion. Show "pick a weight you could do 3 more reps with".
- W2–5 and W8–11: take the heaviest set from the previous plan week's session for that exercise. If every set hit the target reps, suggest +2.5% rounded up to the next step (at least one step). Otherwise suggest the same weight.
- W6: 70% of the W5 weight. W7: the W4 weight. W12: 70% of the W11 weight.
- "Previous week" means the most recent completed plan session earlier in the queue for the **same slot and the same exercise**, not the calendar. A swapped-in secondary alternative therefore progresses on its own history. *(My call.)*

**Rounding steps.** Barbell and machine lifts round to 2.5 kg / 5 lb. Dumbbell lifts (DB Bench, Single-leg RDL, Bulgarian Split Squat, Chest-supported DB Row) round to **2 kg** (the owner's gym dumbbell step; in lb mode the suggestion is rounded in kg first, then shown in lb). Dumbbell weights are logged and suggested **per dumbbell**. Each plan exercise carries its own step in `strengthPlan.ts`.

**Fixed exercises:** no weight suggestion (normal prefill applies).

## 7. Data model (Dexie version 2)

All additions are optional fields, so existing rows stay valid. Add `this.version(2).stores({...})` with any new indexes and an upgrade that changes no existing data.

- `exercises.measure?: 'weight_reps' | 'time' | 'distance'` (missing = `weight_reps`).
- `sets.durationSec?: number` (time measure; `reps` stored as 1, `weightKg` as entered, usually 0).
- `sets.distanceM?: number` (distance measure; `weightKg` = load carried, `reps` stored as 1).
- `workouts.planKey?: string`, e.g. `"b1-test"`, `"b1-w03-A"`, `"b2-w01-B"`. **Indexed**, to find plan workouts quickly. At most one workout per key; starting a key that already has a workout opens that workout instead.
- `workouts.bodyweightKg?: number`.
- `workoutExercises.planSlot?: string`: which plan slot the row fills (e.g. `"A1"`). It drives the pair label, target and swap state, whatever the position. Exercises he adds by hand have no slot and no target.
- **Plan identity:** keys carry the plan id, e.g. `"s1:b1-w03-A"`, where `s1` is the template in `strengthPlan.ts`. Every block repeats that one template. If the plan changes later, it gets a new id and the old template stays in the file, so past workouts keep their targets and labels. *(My call.)*

The queue state is derived, not stored: block N's sessions are done when a workout with that key has ≥1 set. The **current block** = the highest block number with any plan workout (block 1 if none). Next session = the first session of the current block that isn't done. When all are done, Home offers "Start block N+1". That just changes which keys Home offers next; nothing is written until he starts a workout.

**Before the plan starts:** if no plan workout exists, Home shows a "Start your strength plan" card. Its button starts the test session.

## 8. Screens

**Home** (top of page, above the summary):
- "Next workout" card: "Week 3 · Session A" (or "Strength test"), "Block 1 · 7 of 25 done", and the exercise list, one line each: pair label, name, target, suggested weight. Primary button: **Start Week 3 · A**.
- If today's workout for that key already has sets, it's done and the card moves to the next session. If it was started but has no sets, the card button reads **Continue**.
- The existing "Start workout" becomes a secondary button: **Log a workout outside the plan**. Those workouts don't affect the queue.
- After week 12: "Block 1 complete" with **Start block 2**.

Text sketch:

```
┌──────────────────────────────────┐
│ NEXT WORKOUT                     │
│ Week 3 · Session A               │
│ Block 1 · 7 of 25 done           │
│ ─ Box Jump        3×3            │
│ A1 Back Squat     4×4 · ~80 kg   │
│ A2 Weighted Pull-up 4×4 · +10 kg │
│ B1 DB Bench       3×5 · ~24 kg   │
│ B2 Single-leg RDL 3×5 · ~20 kg   │
│ C  Farmer's Carry 3×30–40 m      │
│ [   Start Week 3 · A   ]         │
└──────────────────────────────────┘
  Log a workout outside the plan
```

**Workout page (plan workout):** title shows the plan label under the date, and the general notes are collapsible at the top. Each exercise card shows its target line and suggestion. A small "Swap" control replaces it with one of its alternatives. Swap is only offered **before any set is logged** on that exercise. The target text stays. **Swaps carry forward:** later sessions start with whatever exercise last filled that slot, until he swaps back. *(My call: saves taps if his gym lacks the equipment.)* Time and distance exercises show the right fields: seconds for the hang; metres plus weight for the carry. The test and retest sessions show a bodyweight field.

**Progress / History:** time and distance exercises show best hold (s) or best distance (m) per session in place of the weight charts. PR detection (`lib/prs.ts`) only considers `weight_reps` exercises. History rows for plan workouts show the plan label.

**Settings → Strength plan:** current block and week, and sessions done.

## 9. Backup and CSV

- `BACKUP_VERSION` → 2, including the new fields. Version 1 files still restore: missing fields mean "not a plan workout" and the `weight_reps` measure.
- Validation in `lib/backup.ts` covers the new fields: duration 1–3600 s, distance 1–10000 m, bodyweight 20–300 kg, planKey matching the format, and no duplicate planKey.
- CSV adds columns: `plan_session`, `seconds`, `metres`, `bodyweight_kg`.

## 10. Constraints

- £0: no new services. New npm dependencies only if open-source and needed (none expected).
- iPhone Safari: no unique-direction cursors. The test setup fails them (`src/test/safariIndexedDb.ts`).
- Mobile-first UI matching existing components (`ui.ts` helpers, big tap targets, dark mode, kg/lb).
- Vitest tests for the plan queue logic, the suggestion rules (each rule in §6, including fallbacks and rounding in kg and lb), and the planKey and next-session derivation. Migration tests for the Dexie v1 → v2 upgrade with existing data. Backup v1 → v2 tests.
- Deploys by pushing to `main` (GitHub Actions runs tests and the build).

## 11. Approaches considered

1. **Built-in plan as code data, queue derived from logged workouts (chosen).** Small, testable, and the data is backed up through the existing workout records. Plan edits need a code change, which is acceptable: the plan changes every 12 weeks at most, and the owner works with Claude on the app.
2. **In-app plan editor.** Flexible, but a large UI build for 25 sessions he'd enter once. It also adds the risk of typing errors on a phone. Rejected for v1.
3. **Import the plan from a file (Markdown/CSV) on the phone.** Would avoid a redeploy per plan change, but needs a parser and a file format he'd have to follow. Rejected for v1.

Set detail: the owner chose **time and distance measures** over "everything stays weight × reps" (which would mis-chart hangs and carries) and over full per-set RIR and sides (which would slow logging).

## 12. Left to the builder

- Component structure, file names other than `src/plan/strengthPlan.ts`, and exact wording and visual styling within the existing look.
- How the target text is formatted from the structured fields.
- The order of implementation stages, as long as each stage ships with tests and keeps the app working.
