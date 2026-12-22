// RepMirror core: planned routine vs completed workout. Pure, no I/O.

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function normalizeExercise(ex) {
  const sets = Array.isArray(ex?.sets) ? ex.sets : [];
  return {
    templateId: ex?.exercise_template_id ?? ex?.exerciseTemplateId ?? null,
    title: ex?.title ?? ex?.name ?? ex?.exercise_title ?? 'Unknown exercise',
    sets: sets.map((s) => ({
      type: s?.type ?? 'normal',
      weightKg: num(s?.weight_kg ?? s?.weightKg),
      reps: num(s?.reps),
      repRange: s?.rep_range
        ? { start: num(s.rep_range.start), end: num(s.rep_range.end) }
        : null,
    })),
  };
}

export function normalizeSession(raw, kind) {
  const exercises = (Array.isArray(raw?.exercises) ? raw.exercises : []).map(normalizeExercise);
  return {
    id: raw?.id ?? null,
    kind,
    title: raw?.title ?? (kind === 'routine' ? 'Untitled routine' : 'Untitled workout'),
    startTime: raw?.start_time ?? raw?.startTime ?? null,
    endTime: raw?.end_time ?? raw?.endTime ?? null,
    exercises,
    totalSets: exercises.reduce((a, e) => a + e.sets.length, 0),
  };
}

const keyOf = (e) => (e.templateId ? `id:${e.templateId}` : `title:${e.title.trim().toLowerCase()}`);

function setSummary(sets) {
  const weights = sets.map((s) => s.weightKg).filter((w) => w != null);
  const reps = sets.map((s) => s.reps).filter((r) => r != null);
  return {
    setCount: sets.length,
    topWeightKg: weights.length ? Math.max(...weights) : null,
    totalReps: reps.length ? reps.reduce((a, b) => a + b, 0) : null,
    sets,
  };
}

// Compare one routine (plan) with one workout (actual).
// Matching: exercise_template_id first, exact title fallback. Unmatched stays unmatched.
export function comparePlanVsActual(routineRaw, workoutRaw) {
  const plan = normalizeSession(routineRaw, 'routine');
  const actual = normalizeSession(workoutRaw, 'workout');

  const actualByKey = new Map();
  for (const e of actual.exercises) {
    const k = keyOf(e);
    if (!actualByKey.has(k)) actualByKey.set(k, []);
    actualByKey.get(k).push(e);
  }
  const used = new Set();
  const rows = [];

  for (const p of plan.exercises) {
    const candidates = actualByKey.get(keyOf(p)) ?? [];
    const match = candidates.find((c) => !used.has(c));
    const planned = setSummary(p.sets);
    if (!match) {
      rows.push({ title: p.title, status: 'missed', planned, completed: null, setDiff: -planned.setCount });
      continue;
    }
    used.add(match);
    const completed = setSummary(match.sets);
    const setDiff = completed.setCount - planned.setCount;
    const weightDiffKg =
      planned.topWeightKg != null && completed.topWeightKg != null
        ? +(completed.topWeightKg - planned.topWeightKg).toFixed(2)
        : null;
    const status = setDiff < 0 ? 'partial' : setDiff > 0 ? 'extra-sets' : 'completed';
    rows.push({ title: p.title, status, planned, completed, setDiff, weightDiffKg });
  }
  for (const a of actual.exercises) {
    if (used.has(a)) continue;
    const completed = setSummary(a.sets);
    rows.push({ title: a.title, status: 'added', planned: null, completed, setDiff: completed.setCount });
  }

  const plannedSets = plan.totalSets;
  const completedPlannedSets = rows
    .filter((r) => r.planned)
    .reduce((a, r) => a + Math.min(r.completed?.setCount ?? 0, r.planned.setCount), 0);
  const completionPct = plannedSets ? Math.round((completedPlannedSets / plannedSets) * 100) : null;

  const nextSession = rows
    .filter((r) => r.status === 'missed' || r.status === 'partial')
    .map((r) =>
      r.status === 'missed'
        ? `${r.title}: planned ${r.planned.setCount} sets, none logged. Was skipping it intentional?`
        : `${r.title}: completed ${r.completed.setCount} of ${r.planned.setCount} planned sets. Review whether the missing set was intentional.`,
    );

  return {
    planTitle: plan.title,
    workoutTitle: actual.title,
    workoutStartTime: actual.startTime,
    plannedSets,
    completedSets: actual.totalSets,
    completionPct,
    rows,
    nextSession,
  };
}

// Pick the routine that best matches a workout (most shared exercise template ids).
export function suggestRoutineForWorkout(routinesRaw, workoutRaw) {
  const workout = normalizeSession(workoutRaw, 'workout');
  const workoutKeys = new Set(workout.exercises.map(keyOf));
  let best = null;
  for (const r of routinesRaw ?? []) {
    const plan = normalizeSession(r, 'routine');
    const shared = plan.exercises.filter((e) => workoutKeys.has(keyOf(e))).length;
    const score = plan.exercises.length ? shared / plan.exercises.length : 0;
    if (!best || score > best.score) best = { routineId: r.id, title: plan.title, shared, score };
  }
  return best && best.shared > 0 ? best : null;
}

export function routineReview(routineRaw) {
  const plan = normalizeSession(routineRaw, 'routine');
  const titles = plan.exercises.map((e) => e.title);
  const duplicates = [...new Set(titles.filter((t, i) => titles.indexOf(t) !== i))];
  return {
    planTitle: plan.title,
    exerciseCount: plan.exercises.length,
    totalSets: plan.totalSets,
    duplicates,
    rows: plan.exercises.map((e) => ({ title: e.title, ...setSummary(e.sets) })),
  };
}

export const DEMO = {
  routine: {
    id: 'demo-routine',
    title: 'Upper Body A (sample)',
    exercises: [
      { exercise_template_id: 'DEMO-BENCH', title: 'Bench Press', sets: [
        { type: 'normal', weight_kg: 60, reps: 8 }, { type: 'normal', weight_kg: 60, reps: 8 }, { type: 'normal', weight_kg: 60, reps: 8 }] },
      { exercise_template_id: 'DEMO-OHP', title: 'Shoulder Press', sets: [
        { type: 'normal', weight_kg: 30, reps: 10 }, { type: 'normal', weight_kg: 30, reps: 10 }, { type: 'normal', weight_kg: 30, reps: 10 }] },
      { exercise_template_id: 'DEMO-LAT', title: 'Lat Pulldown', sets: [
        { type: 'normal', weight_kg: 50, reps: 10 }, { type: 'normal', weight_kg: 50, reps: 10 }, { type: 'normal', weight_kg: 50, reps: 10 }] },
    ],
  },
  workout: {
    id: 'demo-workout',
    title: 'Upper Body A (sample)',
    start_time: '2026-12-20T18:00:00Z',
    exercises: [
      { exercise_template_id: 'DEMO-BENCH', title: 'Bench Press', sets: [
        { type: 'normal', weight_kg: 60, reps: 8 }, { type: 'normal', weight_kg: 62.5, reps: 7 }] },
      { exercise_template_id: 'DEMO-OHP', title: 'Shoulder Press', sets: [
        { type: 'normal', weight_kg: 30, reps: 10 }, { type: 'normal', weight_kg: 30, reps: 9 }, { type: 'normal', weight_kg: 30, reps: 9 }] },
      { exercise_template_id: 'DEMO-LATRAISE', title: 'Lateral Raise', sets: [
        { type: 'normal', weight_kg: 8, reps: 14 }, { type: 'normal', weight_kg: 8, reps: 12 }] },
    ],
  },
};
