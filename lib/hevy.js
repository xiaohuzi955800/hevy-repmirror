// Hevy OAuth + API client. Docs: https://developers.hevy.com/authentication
// Scopes requested at app creation: read-workout + read-routine only.

export const SCOPES = ['read-workout', 'read-routine'];

export function appOrigin(req) {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] ?? 'http';
  return `${proto}://${req.headers.host}`;
}
export const redirectUri = (req) => `${appOrigin(req)}/api/auth/callback`;

export function authorizeUrl(req, state) {
  const u = new URL('https://hevy.com/oauth/authorize');
  u.searchParams.set('client_id', process.env.HEVY_CLIENT_ID ?? '');
  u.searchParams.set('redirect_uri', redirectUri(req));
  u.searchParams.set('state', state);
  return u.toString();
}

async function tokenRequest(params) {
  const res = await fetch('https://hevy.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      ...params,
      client_id: process.env.HEVY_CLIENT_ID ?? '',
      client_secret: process.env.HEVY_CLIENT_SECRET ?? '',
    }),
  });
  if (!res.ok) throw new Error(`Hevy token exchange failed (${res.status})`);
  return res.json();
}

export const exchangeCode = (code) => tokenRequest({ grant_type: 'authorization_code', code });
// Refresh tokens are single-use and rotate: caller must persist the new session immediately.
export const refreshTokens = (refreshToken) =>
  tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken });

export function sessionFromToken(t, prev = {}) {
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt: Date.now() + (t.expires_in ?? 3600) * 1000,
    userId: t.user_id ?? prev.userId ?? null,
    username: t.username ?? prev.username ?? null,
    profilePic: t.profile_pic ?? prev.profilePic ?? null,
  };
}

async function apiGet(session, path) {
  const res = await fetch(`https://api.hevyapp.com${path}`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  if (!res.ok) throw new Error(`Hevy API ${path} failed (${res.status})`);
  return res.json();
}

// pageSize caps at 10 on list routes; fetch up to maxPages.
async function apiList(session, path, keyName, maxPages = 5) {
  const items = [];
  for (let page = 1; page <= maxPages; page++) {
    const data = await apiGet(session, `${path}?page=${page}&pageSize=10`);
    items.push(...(data[keyName] ?? []));
    if (page >= (data.page_count ?? 1)) break;
  }
  return items;
}

export const listRoutines = (s) => apiList(s, '/v1/routines', 'routines');
export const listWorkouts = (s) => apiList(s, '/v1/workouts', 'workouts', 3);
