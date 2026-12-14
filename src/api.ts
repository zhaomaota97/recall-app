import * as SecureStore from 'expo-secure-store';

// recall 后端客户端（统一账号 + 数据存 ECS）。替代原 Supabase。
// 登录：手机验证码 → recall-api 走 Logto Experience API → 拿真实 Logto access token。
const BASE = 'https://recall-api.focus.beer';
const TOKEN_KEY = 'recall_access_token';
const REFRESH_KEY = 'recall_refresh_token';
const EXP_KEY = 'recall_token_exp';
const USER_KEY = 'recall_username';

let _token: string | null = null;
let _refresh: string | null = null;
let _exp = 0;
let _username: string | null = null;

export interface RecallUser { username: string }

// 会话失效时通知 App 回到登录页（401 且 refresh 也失败）
let _unauthorizedHandler: (() => void) | null = null;
export function onUnauthorized(cb: () => void) { _unauthorizedHandler = cb; }

// ── 会话 ──
export async function loadSession(): Promise<RecallUser | null> {
  try {
    _token = await SecureStore.getItemAsync(TOKEN_KEY);
    _refresh = await SecureStore.getItemAsync(REFRESH_KEY);
    _username = await SecureStore.getItemAsync(USER_KEY);
    _exp = Number((await SecureStore.getItemAsync(EXP_KEY)) || 0);
  } catch { /* ignore */ }
  if (!_token && !_refresh) return null;
  return { username: _username || '' };
}

export function isLoggedIn(): boolean { return !!_token; }
export function currentUser(): RecallUser | null { return _token ? { username: _username || '' } : null; }

async function setSession(accessToken: string, refreshToken: string | null, expiresIn: number, username?: string) {
  _token = accessToken;
  _refresh = refreshToken || _refresh;
  _exp = Date.now() + (expiresIn || 3600) * 1000;
  if (username !== undefined) _username = username;
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, _token);
    if (_refresh) await SecureStore.setItemAsync(REFRESH_KEY, _refresh);
    await SecureStore.setItemAsync(EXP_KEY, String(_exp));
    if (_username !== null) await SecureStore.setItemAsync(USER_KEY, _username);
  } catch { /* ignore */ }
}

export async function logout() {
  _token = null; _refresh = null; _exp = 0; _username = null;
  try {
    for (const k of [TOKEN_KEY, REFRESH_KEY, EXP_KEY, USER_KEY]) await SecureStore.deleteItemAsync(k);
  } catch { /* ignore */ }
}

// ── 底层请求 ──
async function raw(path: string, opts: RequestInit = {}, auth = true): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(opts.headers as any || {}) };
  if (auth && _token) headers.Authorization = `Bearer ${_token}`;
  return fetch(BASE + path, { ...opts, headers });
}

async function refreshIfNeeded(force = false) {
  if (!_refresh) return false;
  if (!force && _exp && Date.now() < _exp - 60_000) return true;
  const res = await fetch(BASE + '/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: _refresh }),
  });
  if (!res.ok) return false;
  const d = await res.json().catch(() => ({}));
  if (!d.accessToken) return false;
  await setSession(d.accessToken, d.refreshToken || _refresh, d.expiresIn || 3600);
  return true;
}

async function req(path: string, opts: RequestInit = {}, auth = true) {
  await refreshIfNeeded();
  let res = await raw(path, opts, auth);

  if (res.status === 401 && auth) {
    const ok = await refreshIfNeeded(true);
    if (ok) {
      res = await raw(path, opts, auth);
    } else {
      // 续期也失败：清掉本地会话并把用户送回登录页，
      // 而不是留在一个看起来登录了、实际上什么都请求不了的界面
      await logout();
      try { _unauthorizedHandler?.(); } catch { /* ignore */ }
      throw new Error('登录已过期，请重新登录');
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any).error || `HTTP ${res.status}`);
  return data as any;
}

// ── 手机验证码登录 ──
export async function sendSmsCode(phone: string): Promise<{ flowId: string }> {
  return req('/auth/sms/send', { method: 'POST', body: JSON.stringify({ phone }) }, false);
}

export async function verifySmsCode(flowId: string, code: string, phone: string): Promise<RecallUser> {
  const d = await req('/auth/sms/verify', { method: 'POST', body: JSON.stringify({ flowId, code }) }, false);
  await setSession(d.accessToken, d.refreshToken, d.expiresIn, d.username || phone);
  return { username: d.username || phone };
}

// ── 业务 ──
export async function listClips(q = ''): Promise<any[]> {
  const d = await req('/clips' + (q ? `?q=${encodeURIComponent(q)}` : ''));
  return d.clips || [];
}
export async function saveClip(text: string, idempotencyKey?: string): Promise<any> {
  const d = await req('/clips', { method: 'POST', body: JSON.stringify({ text, idempotencyKey }) });
  return d.clip;
}
export async function deleteClip(id: string): Promise<void> {
  await req(`/clips/${id}`, { method: 'DELETE' });
}

/** 账号密码登录（走 recall-api → Logto Experience API） */
export async function loginWithPassword(identifier: string, password: string): Promise<RecallUser> {
  const d = await req('/auth/password/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  }, false);
  await setSession(d.accessToken, d.refreshToken, d.expiresIn, d.username || identifier);
  return { username: d.username || identifier };
}