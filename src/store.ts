import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Clip, PendingClip, PendingStatus } from './types';

const CLIPBOARD_SEEN_KEY = 'clipboard_last_seen';

interface PendingStore {
  pendingClips: Map<string, PendingClip>;
  addPending: (tempId: string, rawText: string) => void;
  updateStatus: (tempId: string, status: PendingStatus, error?: string) => void;
  removePending: (tempId: string) => void;
}

export const usePendingStore = create<PendingStore>((set) => ({
  pendingClips: new Map(),
  addPending: (tempId, rawText) =>
    set((s) => {
      const m = new Map(s.pendingClips);
      m.set(tempId, { tempId, rawText, status: 'parsing' });
      return { pendingClips: m };
    }),
  updateStatus: (tempId, status, error) =>
    set((s) => {
      const m = new Map(s.pendingClips);
      const item = m.get(tempId);
      if (item) m.set(tempId, { ...item, status, error });
      return { pendingClips: m };
    }),
  removePending: (tempId) =>
    set((s) => {
      const m = new Map(s.pendingClips);
      m.delete(tempId);
      return { pendingClips: m };
    }),
}));

const CLIPS_CACHE_KEY = 'clips_app_cache';

interface ClipsStore {
  clips: Clip[];
  loaded: boolean;
  lastSyncAt: number; // 上次从服务端成功同步的时间戳（ms），用于 stale-while-revalidate
  searchKeyword: string;
  setClips: (clips: Clip[]) => void;
  prependClip: (clip: Clip) => void;
  removeClip: (id: string) => void;
  setSearchKeyword: (kw: string) => void;
  reset: () => void;
  initCache: () => Promise<void>;
}

export const useClipsStore = create<ClipsStore>((set) => ({
  clips: [],
  loaded: false,
  lastSyncAt: 0,
  searchKeyword: '',
  setClips: (clips) => {
    set({ clips, loaded: true, lastSyncAt: Date.now() });
    SecureStore.setItemAsync(CLIPS_CACHE_KEY, JSON.stringify(clips)).catch(() => {});
  },
  prependClip: (clip) => {
    set((s) => {
      const newClips = [clip, ...s.clips];
      SecureStore.setItemAsync(CLIPS_CACHE_KEY, JSON.stringify(newClips)).catch(() => {});
      return { clips: newClips };
    });
  },
  removeClip: (id) => {
    set((s) => {
      const newClips = s.clips.filter((c) => c.id !== id);
      SecureStore.setItemAsync(CLIPS_CACHE_KEY, JSON.stringify(newClips)).catch(() => {});
      return { clips: newClips };
    });
  },
  setSearchKeyword: (searchKeyword) => set({ searchKeyword }),
  reset: () => {
    set({ clips: [], loaded: false, lastSyncAt: 0, searchKeyword: '' });
    SecureStore.deleteItemAsync(CLIPS_CACHE_KEY).catch(() => {});
  },
  initCache: async () => {
    try {
      if (useClipsStore.getState().loaded) return;
      const stored = await SecureStore.getItemAsync(CLIPS_CACHE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          // 缓存即可立即展示，标记为已加载；lastSyncAt 保持 0，
          // 让列表页进入时仍会在后台静默拉取一次最新数据
          set({ clips: parsed, loaded: true });
        }
      }
    } catch {}
  },
}));

// ─── 新增：剪贴板记忆中枢 ─────────────────────────────────────────
interface ClipboardStore {
  lastProcessedText: string | null;
  checkTrigger: number;
  setLastProcessedText: (text: string) => void;
  triggerCheck: () => void;
  init: () => Promise<void>;
}

export const useClipboardStore = create<ClipboardStore>((set) => ({
  lastProcessedText: null,
  checkTrigger: 0,
  setLastProcessedText: (text) => {
    set({ lastProcessedText: text });
    SecureStore.setItemAsync(CLIPBOARD_SEEN_KEY, text).catch(() => {});
  },
  triggerCheck: () => set((s) => ({ checkTrigger: s.checkTrigger + 1 })),
  init: async () => {
    try {
      const stored = await SecureStore.getItemAsync(CLIPBOARD_SEEN_KEY);
      if (stored) set({ lastProcessedText: stored });
    } catch {}
  },
}));