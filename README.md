# RepMirror

**Your plan is the promise. Your workout is the proof.**

RepMirror connects to Hevy (read-only) and shows exactly what changed between the routine you planned and the workout you actually completed — missed, partial, added, exercise by exercise, set by set, with a short "before your next session" checklist.

Built for **Hevy Labs** (Utility category). Deadline 2027-01-16 23:59 PST.

## Why

Hevy records both your routines (the plan) and your workouts (the proof), but never puts them side by side. RepMirror does one thing: plan vs actual, with every number traceable to the raw Hevy sets. No AI guesses, no write access, no medical advice.

## Permissions

Only two read-only scopes, chosen at OAuth app creation:

- `read-workout` — completed workouts
- `read-routine` — planned routines

No `modify-*`, no body measurements, no profile scope. Tokens are exchanged server-side and stored in an encrypted, httpOnly cookie; the client secret never reaches the browser.

## Empty-account behaviour

Judges may connect an account with little data, so RepMirror never shows a blank page:

- Routine + workout → full Mirror Report (auto-suggests the best-matching routine, user can override)
- Routine only → routine review, no invented completion rate
- Workout only / neither → clear next step in Hevy, plus a clearly labelled sample report

## Run locally

```bash
node server.mjs          # http://localhost:3000, sample report works without credentials
node --test              # unit tests for the comparison engine
```

## Deploy (Netlify, free tier)

Import this repo in Netlify ("Import from Git"). `netlify.toml` already sets
publish directory `public`, functions directory `netlify/functions`, and
rewrites that keep the `/api/*` paths (including the OAuth callback
`/api/auth/callback`) unchanged. No build command is needed. Set environment
variables in the Netlify site settings:

| Variable | Value |
|---|---|
| `HEVY_CLIENT_ID` | from the Hevy developer portal OAuth app |
| `HEVY_CLIENT_SECRET` | from the Hevy developer portal OAuth app |
| `SESSION_SECRET` | random string, 32+ characters |
| `APP_ORIGIN` | final production origin, e.g. `https://hevy-repmirror.netlify.app` |

Register the redirect URI in the Hevy app exactly as `APP_ORIGIN + /api/auth/callback`.
After changing environment variables, trigger a redeploy so the functions pick them up.

## How matching works

Exercises match by Hevy `exercise_template_id`, then exact title. Unmatched exercises stay unmatched (Missed / Added) — never guessed. Completion counts at most the planned sets per exercise, so extra work cannot hide a missed exercise.
