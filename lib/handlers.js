import { randomBytes, timingSafeEqual } from 'node:crypto';
import { authorizeUrl, exchangeCode, listRoutines, listWorkouts, refreshTokens, sessionFromToken, SCOPES } from './hevy.js';
import { clearSessionCookie, getSession, setSessionCookie, setStateCookie, takeState } from './session.js';
import { comparePlanVsActual, routineReview, suggestRoutineForWorkout, DEMO } from './compare.js';

const json = (res, status, obj) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
};
const redirect = (res, to) => {
  res.statusCode = 302;
  res.setHeader('Location', to);
  res.end();
};
const configured = () => Boolean(process.env.HEVY_CLIENT_ID && process.env.HEVY_CLIENT_SECRET && process.env.SESSION_SECRET);

export function loginHandler(req, res) {
  if (!configured()) return redirect(res, '/?error=not_configured');
  const state = randomBytes(24).toString('base64url');
  setStateCookie(req, res, state);
  return redirect(res, authorizeUrl(req, state));
}

export async function callbackHandler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const expected = takeState(req, res);
  if (url.searchParams.get('error')) return redirect(res, '/?error=access_denied');
  const state = url.searchParams.get('state') ?? '';
  const ok =
    expected && state.length === expected.length &&
    timingSafeEqual(Buffer.from(state), Buffer.from(expected));
  if (!ok) return redirect(res, '/?error=bad_state');
  const code = url.searchParams.get('code');
  if (!code) return redirect(res, '/?error=no_code');
  try {
    const token = await exchangeCode(code);
    // takeState already set one Set-Cookie; append session cookie.
    const prev = res.getHeader('Set-Cookie');
    setSessionCookie(req, res, sessionFromToken(token));
    const sessionCookie = res.getHeader('Set-Cookie');
    res.setHeader('Set-Cookie', [prev, sessionCookie].flat().filter(Boolean));
    return redirect(res, '/?connected=1');
  } catch {
    return redirect(res, '/?error=token_exchange');
  }
}

export function logoutHandler(req, res) {
  clearSessionCookie(req, res);
  return json(res, 200, { ok: true });
}

export function demoHandler(req, res) {
  return json(res, 200, {
    sample: true,
    report: comparePlanVsActual(DEMO.routine, DEMO.workout),
  });
}

// Returns a usable session, refreshing (and persisting rotation) when near expiry.
async function freshSession(req, res) {
  let session = getSession(req);
  if (!session) return null;
  if (Date.now() > session.expiresAt - 60_000) {
    const token = await refreshTokens(session.refreshToken);
    session = sessionFromToken(token, session);
    setSessionCookie(req, res, session);
  }
  return session;
}

export async function dataHandler(req, res) {
  if (!configured()) return json(res, 503, { error: 'not_configured', scopes: SCOPES });
  let session;
  try {
    session = await freshSession(req, res);
  } catch {
    clearSessionCookie(req, res);
    return json(res, 401, { error: 'session_expired' });
  }
  if (!session) return json(res, 401, { error: 'not_connected' });
  try {
    const [routines, workouts] = await Promise.all([listRoutines(session), listWorkouts(session)]);
    const url = new URL(req.url, 'http://localhost');
    const routineId = url.searchParams.get('routineId');
    const workoutId = url.searchParams.get('workoutId');

    const payload = {
      username: session.username,
      profilePic: session.profilePic,
      scopes: SCOPES,
      routines: routines.map((r) => ({ id: r.id, title: r.title, exerciseCount: r.exercises?.length ?? 0 })),
      workouts: workouts.map((w) => ({ id: w.id, title: w.title, startTime: w.start_time ?? null })),
      mode: 'empty',
      report: null,
      review: null,
      suggestion: null,
    };

    const workout = workouts.find((w) => w.id === workoutId) ?? workouts[0] ?? null;
    if (workout) payload.suggestion = suggestRoutineForWorkout(routines, workout);
    const routine =
      routines.find((r) => r.id === routineId) ??
      routines.find((r) => r.id === payload.suggestion?.routineId) ??
      null;

    if (routine && workout) {
      payload.mode = 'mirror';
      payload.selected = { routineId: routine.id, workoutId: workout.id };
      payload.report = comparePlanVsActual(routine, workout);
    } else if (routine ?? routines[0]) {
      payload.mode = 'routine-review';
      payload.review = routineReview(routine ?? routines[0]);
    } else if (workout) {
      payload.mode = 'workout-only';
    }
    return json(res, 200, payload);
  } catch (e) {
    return json(res, 502, { error: 'hevy_api', message: String(e.message ?? e) });
  }
}
