import { sb, SUPABASE_URL } from './supabase';
import { usePendingStore, useClipsStore } from './store';

// 收录保存的核心网络流程（无 UI 副作用）：发请求 → 成功落库并从待办移除 / 失败标记 error。
// idempotencyKey 透传 tempId，便于后端做幂等去重——这样「启动续传」即使在
//「服务端已保存但 App 在清理前被杀」的边界场景重发，也不会产生重复记录（需后端配合实现 upsert）。
export async function saveClipCore(tempId: string, rawText: string): Promise<void> {
  const pending = usePendingStore.getState();
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { pending.updateStatus(tempId, 'error', '未登录'); return; }

    pending.updateStatus(tempId, 'saving');

    const res = await fetch(`${SUPABASE_URL}/functions/v1/parse-and-save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
      body: JSON.stringify({ text: rawText, idempotencyKey: tempId }),
    });
    const result = await res.json();

    if (res.ok && result.clip) {
      pending.removePending(tempId);
      useClipsStore.getState().prependClip(result.clip);
    } else {
      pending.updateStatus(tempId, 'error', result?.error || '请求失败');
    }
  } catch (e: any) {
    pending.updateStatus(tempId, 'error', e?.message || '网络错误');
  }
}

// 启动续传：把上次被中断（App 被杀时仍停在 parsing / saving 状态）的收录重新发起。
// 已是 error 的项不自动重试，留给用户在列表里手动「重试」。
export function resumePendingSaves(): void {
  Array.from(usePendingStore.getState().pendingClips.values())
    .filter((it) => it.status === 'parsing' || it.status === 'saving')
    .forEach((it) => { saveClipCore(it.tempId, it.rawText); });
}
