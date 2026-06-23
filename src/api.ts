import * as SecureStore from 'expo-secure-store';

// recall 后端客户端（统一账号体系 + 数据存 ECS）。替代原 Supabase。
// 账号经 recall-api 走 Logto；token 是 recall 自签的 session JWT，存 SecureStore。
const BASE = 'https://recall-api.focus.beer';
const TOKEN_KEY = 'recall_token';
const USER_KEY = 'recall_username';

let _token: string | null = null;
let _username: string | null = null;

export interface RecallUser { username: string }

// 启动时从磁盘恢复登录态。返回用户或 null。
export async function loadSession(): Promise<RecallUser | null> {
  try {
    _token = await SecureStore.getItemAsync(TOKEN_KEY);
    _username = await SecureStore.getItemAsync(USER_KEY);
  } catch { /* ignore */ }
  return _token ? { username: _username || '' } : null;
}
export function isLoggedIn(): boolean { return !!_token; }
export function currentUser(): RecallUser | null { return _token ? { username: _username || '' } : null; }

async function setSession(token: string, username: string) {
  _token = token; _username = username;
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await SecureStore.setItemAsync(USER_KEY, username || '');
  } catch { /* ignore */ }
}
export async function logout() {
  _token = null; _username = null;
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch { /* ignore */ }
}

async function req(path: string, opts: RequestInit = {}, auth = true) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(opts.headers as any || {}) };
  if (auth && _token) headers.Authorization = `Bearer ${_token}`;
  const res = await fetch(BASE + path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any).error || `HTTP ${res.status}`);
  return data as any;
}

export async function register(username: string, password: string): Promise<RecallUser> {
  const d = await req('/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) }, false);
  await setSession(d.token, d.username);
  return { username: d.username };
}
export async function login(username: string, password: string): Promise<RecallUser> {
  const d = await req('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }, false);
  await setSession(d.token, d.username);
  return { username: d.username };
}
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
