import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, ActivityIndicator, Animated, ScrollView,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

// ─── Supabase ──────────────────────────────────────────────────
const SUPABASE_URL = 'https://rdttumepxpjfsmiptadf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_RSkCLeosE9Hatw_O3okR5A_6badDdwF';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: {
      getItem: (key: string) => SecureStore.getItemAsync(key),
      setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
      removeItem: (key: string) => SecureStore.deleteItemAsync(key),
    },
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ─── Types ─────────────────────────────────────────────────────
type Screen = 'auth' | 'paste' | 'list' | 'detail' | 'me';
type PendingStatus = 'parsing' | 'saving' | 'error';

interface ParsedClip {
  type?: string;
  title?: string;
  summary?: string;
  keywords?: string[];
  extra?: Record<string, unknown>;
}

interface Clip {
  id: string;
  raw_text: string;
  parsed: ParsedClip;
  created_at: string;
}

interface PendingClip {
  tempId: string;
  rawText: string;
  status: PendingStatus;
  error?: string;
}

// ─── Zustand Store ─────────────────────────────────────────────
interface PendingStore {
  pendingClips: Map<string, PendingClip>;
  addPending: (tempId: string, rawText: string) => void;
  updateStatus: (tempId: string, status: PendingStatus, error?: string) => void;
  removePending: (tempId: string) => void;
}

const usePendingStore = create<PendingStore>((set) => ({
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

// ─── Toast ─────────────────────────────────────────────────────
function useToast() {
  const [toast, setToast] = useState({ msg: '', type: 'ok', key: 0 });
  const show = useCallback((msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast((t) => ({ msg, type, key: t.key + 1 }));
  }, []);
  return { toast, show };
}

function Toast({ msg, type, toastKey }: { msg: string; type: string; toastKey: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!msg) return;
    opacity.setValue(0);
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start();
  }, [toastKey]);

  return (
    <Animated.View style={[s.toast, type === 'err' && s.toastErr, { opacity }]}>
      <Text style={s.toastText}>{msg}</Text>
    </Animated.View>
  );
}

// ─── Auth Screen ───────────────────────────────────────────────
function AuthScreen({ onLogin }: { onLogin: (user: any) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [errColor, setErrColor] = useState('red');
  const [loading, setLoading] = useState(false);

  const login = async () => {
    setLoading(true); setErrMsg('');
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) { setErrColor('red'); setErrMsg(error.message); return; }
    onLogin(data.user);
  };

  const register = async () => {
    if (!email || !password) { setErrColor('red'); setErrMsg('请填写邮箱和密码'); return; }
    if (password.length < 6) { setErrColor('red'); setErrMsg('密码至少 6 位'); return; }
    setLoading(true); setErrMsg('');
    const { error } = await sb.auth.signUp({ email: email.trim(), password });
    setLoading(false);
    if (error) { setErrColor('red'); setErrMsg(error.message); return; }
    setErrColor('green'); setErrMsg('✓ 注册成功，请去邮箱点击确认链接后再登录');
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <View style={s.authWrap}>
        <Text style={s.authTitle}>Recall</Text>
        <Text style={s.authSub}>留着，日后想起</Text>
        <TextInput style={s.input} placeholder="邮箱" value={email} onChangeText={setEmail}
          autoCapitalize="none" keyboardType="email-address" />
        <TextInput style={s.input} placeholder="密码" value={password} onChangeText={setPassword}
          secureTextEntry />
        {!!errMsg && <Text style={[s.errText, { color: errColor }]}>{errMsg}</Text>}
        <TouchableOpacity style={s.btn} onPress={login} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>登录</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={[s.btn, s.btnSecondary]} onPress={register} disabled={loading}>
          <Text style={[s.btnText, { color: '#222' }]}>注册</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Paste Screen ──────────────────────────────────────────────
function PasteScreen({ showToast }: { showToast: (m: string, t?: 'ok' | 'err') => void }) {
  const [text, setText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const { addPending, updateStatus, removePending } = usePendingStore();

  const handleSave = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setText('');
    setStatusMsg('✓ 已提交，后台处理中…');
    setTimeout(() => setStatusMsg(''), 3000);

    const tempId = Date.now().toString();
    addPending(tempId, trimmed);

    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) throw new Error('未登录');
      updateStatus(tempId, 'saving');

      const res = await fetch(`${SUPABASE_URL}/functions/v1/parse-and-save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ text: trimmed }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || '请求失败');
      removePending(tempId);
      showToast('✓ ' + (result.clip?.parsed?.title || '已保存'));
    } catch (e: any) {
      updateStatus(tempId, 'error', e.message);
      showToast('⚠ 保存失败', 'err');
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.pageHeader}><Text style={s.pageHeaderText}>➕ 存一条</Text></View>
        <View style={s.pasteBody}>
          <TextInput
            style={s.textarea}
            placeholder="把任何内容粘贴进来……"
            value={text}
            onChangeText={setText}
            multiline
            textAlignVertical="top"
          />
          <TouchableOpacity style={s.btn} onPress={handleSave}>
            <Text style={s.btnText}>解析并保存</Text>
          </TouchableOpacity>
          {!!statusMsg && <Text style={s.statusOk}>{statusMsg}</Text>}
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

// ─── List Screen ───────────────────────────────────────────────
function ListScreen({
  onDetail,
  showToast,
}: {
  onDetail: (clip: Clip) => void;
  showToast: (m: string, t?: 'ok' | 'err') => void;
}) {
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const { pendingClips } = usePendingStore();
  const pendingList = Array.from(pendingClips.values());

  const loadClips = useCallback(async (kw = '') => {
    setLoading(true);
    let query = sb.from('clips').select('*').order('created_at', { ascending: false });
    if (kw) query = query.ilike('parsed->>keywords', `%${kw}%`);
    const { data, error } = await query;
    setLoading(false);
    if (error) { showToast(error.message, 'err'); return; }
    setClips(data as Clip[]);
  }, []);

  useEffect(() => { loadClips(); }, [pendingClips.size]);

  const deleteClip = async (id: string) => {
    const { error } = await sb.from('clips').delete().eq('id', id);
    if (!error) setClips((c) => c.filter((x) => x.id !== id));
    else showToast('删除失败', 'err');
  };

  const total = clips.length + pendingList.length;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <View style={s.pageHeader}>
        <Text style={s.pageHeaderText}>📋 我的收藏（{total} 条）</Text>
      </View>
      <View style={s.searchBar}>
        <TextInput
          style={[s.input, { flex: 1, marginBottom: 0 }]}
          placeholder="搜索关键词…"
          value={keyword}
          onChangeText={setKeyword}
          onSubmitEditing={() => loadClips(keyword)}
          returnKeyType="search"
        />
        {!!keyword && (
          <TouchableOpacity onPress={() => { setKeyword(''); loadClips(''); }} style={s.clearBtn}>
            <Text style={{ fontSize: 18, color: '#bbb' }}>×</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading && <ActivityIndicator style={{ marginTop: 20 }} />}

      <FlatList
        data={[...pendingList.map(p => ({ _pending: true, ...p })), ...clips] as any[]}
        keyExtractor={(item) => item.tempId ?? item.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        ListEmptyComponent={
          !loading ? <Text style={s.emptyText}>暂无内容</Text> : null
        }
        renderItem={({ item }) => {
          if (item._pending) {
            const p = item as PendingClip;
            const isErr = p.status === 'error';
            return (
              <View style={[s.card, s.cardPending, isErr && s.cardPendingErr]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  {!isErr && <ActivityIndicator size="small" color="#aaa" />}
                  <Text style={{ fontSize: 12, color: '#aaa' }}>
                    {isErr ? `⚠ ${p.error}` : p.status === 'saving' ? '保存中…' : '解析中…'}
                  </Text>
                </View>
                <Text style={{ fontSize: 13, color: '#bbb' }} numberOfLines={2}>{p.rawText}</Text>
              </View>
            );
          }
          const c = item as Clip;
          const p = c.parsed || {};
          return (
            <TouchableOpacity style={s.card} onPress={() => onDetail(c)} activeOpacity={0.7}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <View style={s.typeBadge}>
                    <Text style={s.typeBadgeText}>{p.type || '未分类'}</Text>
                  </View>
                  <Text style={s.cardTitle} numberOfLines={1}>{p.title || '无标题'}</Text>
                  <Text style={s.cardSummary} numberOfLines={2}>{p.summary || ''}</Text>
                  <Text style={s.cardDate}>{new Date(c.created_at).toLocaleString('zh-CN')}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => Alert.alert('确认删除', '删除后无法恢复', [
                    { text: '取消', style: 'cancel' },
                    { text: '删除', style: 'destructive', onPress: () => deleteClip(c.id) },
                  ])}
                  style={s.deleteBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={s.deleteBtnText}>×</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

// ─── Detail Screen ─────────────────────────────────────────────
function DetailScreen({ clip, onBack }: { clip: Clip; onBack: () => void }) {
  const p = clip.parsed || {};
  const extra = p.extra || {};
  const extraEntries = Object.entries(extra);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={s.detailBody}>
        <TouchableOpacity onPress={onBack} style={s.backBtn}>
          <Text style={s.backBtnText}>← 返回</Text>
        </TouchableOpacity>
        <View style={s.typeBadge}>
          <Text style={s.typeBadgeText}>{p.type || '未分类'}</Text>
        </View>
        <Text style={s.detailTitle}>{p.title || '无标题'}</Text>
        <Text style={s.detailSummary}>{p.summary || ''}</Text>

        {!!p.keywords?.length && (
          <View style={s.detailSection}>
            <Text style={s.detailSectionTitle}>关键词</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {p.keywords.map((k, i) => (
                <View key={i} style={s.kw}><Text style={s.kwText}>{k}</Text></View>
              ))}
            </View>
          </View>
        )}

        {extraEntries.length > 0 && (
          <View style={s.detailSection}>
            <Text style={s.detailSectionTitle}>详细信息</Text>
            {extraEntries.map(([k, v]) => (
              <View key={k} style={s.extraRow}>
                <Text style={s.extraKey}>{k}</Text>
                <Text style={s.extraVal}>{Array.isArray(v) ? v.join('、') : String(v)}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={s.detailSection}>
          <Text style={s.detailSectionTitle}>原始内容</Text>
          <View style={s.rawBox}>
            <Text style={s.rawText} selectable>{clip.raw_text}</Text>
          </View>
        </View>

        <Text style={s.detailDate}>{new Date(clip.created_at).toLocaleString('zh-CN')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Me Screen ─────────────────────────────────────────────────
function MeScreen({ user, onLogout }: { user: any; onLogout: () => void }) {
  const logout = async () => {
    await sb.auth.signOut();
    onLogout();
  };
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <View style={s.pageHeader}><Text style={s.pageHeaderText}>👤 我的</Text></View>
      <View style={{ padding: 16, gap: 12 }}>
        <Text style={{ fontSize: 14, color: '#888' }}>{user?.email}</Text>
        <TouchableOpacity style={[s.btn, s.btnSecondary]} onPress={logout}>
          <Text style={[s.btnText, { color: '#222' }]}>退出登录</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ─── Bottom Nav ────────────────────────────────────────────────
function BottomNav({ active, onChange }: { active: Screen; onChange: (s: Screen) => void }) {
  const insets = useSafeAreaInsets();
  const tabs: { screen: Screen; label: string }[] = [
    { screen: 'paste', label: '➕' },
    { screen: 'list', label: '📋' },
    { screen: 'me', label: '👤' },
  ];
  return (
    <View style={[s.nav, { paddingBottom: insets.bottom }]}>
      {tabs.map((t) => (
        <TouchableOpacity key={t.screen} style={s.navBtn} onPress={() => onChange(t.screen)}>
          <Text style={[s.navIcon, active === t.screen && s.navIconActive]}>{t.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── App Root ──────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState<Screen>('auth');
  const [user, setUser] = useState<any>(null);
  const [detailClip, setDetailClip] = useState<Clip | null>(null);
  const { toast, show: showToast } = useToast();

  useEffect(() => {
    sb.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) { setUser(session.user); setScreen('list'); }
    });
    const { data: { subscription } } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) { setUser(session.user); setScreen('list'); }
      else { setUser(null); setScreen('auth'); }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleDetail = (clip: Clip) => {
    setDetailClip(clip);
    setScreen('detail');
  };

  const renderScreen = () => {
    switch (screen) {
      case 'auth':   return <AuthScreen onLogin={(u) => { setUser(u); setScreen('list'); }} />;
      case 'paste':  return <PasteScreen showToast={showToast} />;
      case 'list':   return <ListScreen onDetail={handleDetail} showToast={showToast} />;
      case 'detail': return detailClip ? <DetailScreen clip={detailClip} onBack={() => setScreen('list')} /> : null;
      case 'me':     return <MeScreen user={user} onLogout={() => { setUser(null); setScreen('auth'); }} />;
    }
  };

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: '#fff' }}>
        {renderScreen()}
        {user && screen !== 'auth' && (
          <BottomNav
            active={screen === 'detail' ? 'list' : screen}
            onChange={(s) => setScreen(s)}
          />
        )}
        <Toast msg={toast.msg} type={toast.type} toastKey={toast.key} />
      </View>
    </SafeAreaProvider>
  );
}

// ─── Styles ────────────────────────────────────────────────────
const s = StyleSheet.create({
  // Auth
  authWrap:        { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  authTitle:       { fontSize: 32, fontWeight: 'bold', textAlign: 'center' },
  authSub:         { fontSize: 15, color: '#888', textAlign: 'center', marginBottom: 8 },
  errText:         { fontSize: 13 },

  // Common
  input:           { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, fontSize: 15, marginBottom: 0, backgroundColor: '#fff' },
  btn:             { backgroundColor: '#222', borderRadius: 8, padding: 12, alignItems: 'center' },
  btnSecondary:    { backgroundColor: '#f0f0f0' },
  btnText:         { color: '#fff', fontSize: 15, fontWeight: '600' },

  // Page Header
  pageHeader:      { padding: 16, borderBottomWidth: 1, borderBottomColor: '#eee' },
  pageHeaderText:  { fontSize: 18, fontWeight: 'bold' },

  // Paste
  pasteBody:       { padding: 16, gap: 10 },
  textarea:        { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, fontSize: 15, minHeight: 140, backgroundColor: '#fff' },
  statusOk:        { fontSize: 13, color: 'green' },

  // List
  searchBar:       { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
  clearBtn:        { padding: 6 },
  emptyText:       { color: '#aaa', fontSize: 14, textAlign: 'center', marginTop: 40 },

  // Card
  card:            { borderWidth: 1, borderColor: '#eee', borderRadius: 10, padding: 12, backgroundColor: '#fff' },
  cardPending:     { opacity: 0.65 },
  cardPendingErr:  { borderColor: '#f5c6c6' },
  cardTitle:       { fontWeight: '600', fontSize: 15, marginBottom: 4 },
  cardSummary:     { fontSize: 13, color: '#666', lineHeight: 19 },
  cardDate:        { fontSize: 11, color: '#aaa', marginTop: 6 },
  deleteBtn:       { padding: 4 },
  deleteBtnText:   { fontSize: 20, color: '#ccc' },

  // Badge
  typeBadge:       { alignSelf: 'flex-start', backgroundColor: '#f0f0f0', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, marginBottom: 6 },
  typeBadgeText:   { fontSize: 11, color: '#555' },

  // Detail
  detailBody:      { padding: 16 },
  backBtn:         { marginBottom: 12 },
  backBtnText:     { fontSize: 15, color: '#888' },
  detailTitle:     { fontSize: 20, fontWeight: 'bold', marginVertical: 8 },
  detailSummary:   { fontSize: 14, color: '#555', lineHeight: 22 },
  detailSection:   { marginTop: 20 },
  detailSectionTitle: { fontSize: 12, color: '#aaa', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  kw:              { backgroundColor: '#f0f0f0', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3 },
  kwText:          { fontSize: 12 },
  extraRow:        { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  extraKey:        { width: '40%', fontSize: 13, color: '#888' },
  extraVal:        { flex: 1, fontSize: 13 },
  rawBox:          { backgroundColor: '#f8f8f8', borderRadius: 8, padding: 12 },
  rawText:         { fontSize: 13, color: '#555', lineHeight: 20 },
  detailDate:      { fontSize: 11, color: '#ccc', marginTop: 16 },

  // Nav
  nav:             { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#eee', backgroundColor: '#fff' },
  navBtn:          { flex: 1, alignItems: 'center', paddingVertical: 12 },
  navIcon:         { fontSize: 22, opacity: 0.35 },
  navIconActive:   { opacity: 1 },

  // Toast
  toast:           { position: 'absolute', bottom: 90, alignSelf: 'center', backgroundColor: '#333', paddingHorizontal: 18, paddingVertical: 9, borderRadius: 20 },
  toastErr:        { backgroundColor: '#c44' },
  toastText:       { color: '#fff', fontSize: 14 },
});
