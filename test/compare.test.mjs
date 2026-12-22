import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparePlanVsActual, suggestRoutineForWorkout, routineReview, DEMO } from '../lib/compare.js';

test('demo: partial + completed + missed + added, completion capped per exercise', () => {
  const r = comparePlanVsActual(DEMO.routine, DEMO.workout);
  assert.equal(r.plannedSets, 9);
  assert.equal(r.completedSets, 7);
  assert.equal(r.completionPct, 56); // (2+3+0)/9
  const byTitle = Object.fromEntries(r.rows.map((x) => [x.title, x]));
  assert.equal(byTitle['Bench Press'].status, 'partial');
  assert.equal(byTitle['Bench Press'].weightDiffKg, 2.5);
  assert.equal(byTitle['Shoulder Press'].status, 'completed');
  assert.equal(byTitle['Lat Pulldown'].status, 'missed');
  assert.equal(byTitle['Lateral Raise'].status, 'added');
  assert.equal(r.nextSession.length, 2);
});

test('extra sets cannot hide a missed exercise', () => {
  const plan = { title: 'P', exercises: [
    { exercise_template_id: 'A', title: 'A', sets: [{ weight_kg: 10, reps: 5 }] },
    { exercise_template_id: 'B', title: 'B', sets: [{ weight_kg: 10, reps: 5 }] }] };
  const actual = { title: 'W', exercises: [
    { exercise_template_id: 'A', title: 'A', sets: [{ weight_kg: 10, reps: 5 }, { weight_kg: 10, reps: 5 }, { weight_kg: 10, reps: 5 }] }] };
  const r = comparePlanVsActual(plan, actual);
  assert.equal(r.completionPct, 50);
  assert.equal(r.rows[0].status, 'extra-sets');
});

test('title fallback matching when template id missing; unmatched stays unmatched', () => {
  const plan = { title: 'P', exercises: [{ title: 'Squat', sets: [{ weight_kg: 80, reps: 5 }] }] };
  const actual = { title: 'W', exercises: [{ title: 'squat', sets: [{ weight_kg: 80, reps: 5 }] }, { title: 'Curl', sets: [{ weight_kg: 10, reps: 10 }] }] };
  const r = comparePlanVsActual(plan, actual);
  assert.equal(r.rows[0].status, 'completed');
  assert.equal(r.rows[1].status, 'added');
});

test('empty plan/workout does not crash', () => {
  const r = comparePlanVsActual({ title: 'P', exercises: [] }, { title: 'W', exercises: [] });
  assert.equal(r.completionPct, null);
  assert.deepEqual(r.rows, []);
});

test('suggest routine by shared templates; null when none share', () => {
  const routines = [
    { id: 'r1', title: 'Legs', exercises: [{ exercise_template_id: 'SQ', title: 'Squat', sets: [] }] },
    { id: 'r2', title: 'Upper', exercises: [{ exercise_template_id: 'BP', title: 'Bench', sets: [] }] },
  ];
  const workout = { title: 'W', exercises: [{ exercise_template_id: 'BP', title: 'Bench', sets: [] }] };
  assert.equal(suggestRoutineForWorkout(routines, workout).routineId, 'r2');
  assert.equal(suggestRoutineForWorkout(routines, { title: 'W', exercises: [] }), null);
});

test('routine review flags duplicates, invents no completion', () => {
  const review = routineReview({ title: 'P', exercises: [
    { title: 'Curl', sets: [{ weight_kg: 10, reps: 10 }] },
    { title: 'Curl', sets: [{ weight_kg: 12, reps: 8 }] }] });
  assert.deepEqual(review.duplicates, ['Curl']);
  assert.equal(review.totalSets, 2);
});
