import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, ActivityIndicator, Modal, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as api from '../api';
import { saveClipCore } from '../saveClip';
import { usePendingStore, useClipsStore } from '../store';
import { Clip, PendingClip } from '../types';
import { s, THEME } from '../styles';

export default function ListScreen({
  onDetail,
  showToast,
}: {
  onDetail: (clip: Clip) => void;
  showToast: (m: string, t?: 'ok' | 'err') => void;
}) {
  const { clips, searchKeyword, setClips, removeClip, setSearchKeyword } = useClipsStore();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [keyword, setKeyword] = useState(searchKeyword);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const { pendingClips, removePending, updateStatus } = usePendingStore();
  const pendingList = Array.from(pendingClips.values());

  // mode：
  //   'block'  - 全屏转圈（无缓存的首次加载、搜索、清空搜索等内容会整体替换的场景）
  //   'refresh'- 下拉刷新控件
  //   'silent' - 后台静默刷新，不显示任何加载指示（有缓存时进入页面的默认刷新）
  const loadClips = useCallback(async (kw = '', mode: 'block' | 'refresh' | 'silent' = 'silent') => {
    const safeKw = kw.trim();
    setSearchKeyword(kw);
    if (mode === 'refresh') setRefreshing(true);
    else if (mode === 'block') setLoading(true);

    const filterGarbage = (clips: any[]) => {
      if (!safeKw) return clips;
      return clips.filter(c => {
        const txt = c.raw_text || '';
        const hasVocab = /[a-zA-Z0-9\u4e00-\u9fa5]/.test(txt);
        return hasVocab || txt.trim().length > 2;
      });
    };

    try {
      const data = await api.listClips(safeKw); // 关键词时后端做文本搜索（ILIKE raw_text/parsed）
      setRefreshing(false);
      setLoading(false);
      setClips(filterGarbage(data) as Clip[]);
    } catch (e: any) {
      setRefreshing(false);
      setLoading(false);
      showToast(e?.message || '加载失败', 'err');
    }
  }, []);

  // 进入列表：缓存优先 + 后台静默刷新（stale-while-revalidate）
  // - 本地一条都没有：全屏转圈拉取（真正的首次加载）
  // - 有缓存但已过期(>60s 未同步)：先用缓存渲染，后台静默刷新
  // - 有缓存且新鲜：直接用缓存，不打网络
  useEffect(() => {
    const { clips: cached, lastSyncAt } = useClipsStore.getState();
    if (cached.length === 0) loadClips('', 'block');
    else if (Date.now() - lastSyncAt > 60_000) loadClips('', 'silent');
  }, []);

  const deleteClip = async (id: string) => {
    try { await api.deleteClip(id); removeClip(id); }
    catch { showToast('操作失败', 'err'); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.bg }} edges={['top']}>
      <View style={s.searchWrap}>
        <TextInput
          style={s.searchInput}
          placeholder={clips.length ? `从 ${clips.length} 条收录中搜索` : "暂无收录内容"}
          placeholderTextColor={THEME.textLight}
          value={keyword}
          onChangeText={setKeyword}
          onSubmitEditing={() => loadClips(keyword, 'block')}
          returnKeyType="search"
        />
        {!!keyword && (
          <TouchableOpacity onPress={() => { setKeyword(''); loadClips('', 'block'); }} style={s.clearBtn}>
            <Text style={s.clearBtnText}>×</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading && <ActivityIndicator style={{ marginTop: 24 }} color={THEME.textMain} />}

      <FlatList
        data={[...(keyword ? [] : pendingList.map(p => ({ _pending: true, ...p }))), ...clips] as any[]}
        keyExtractor={(item) => item.tempId ?? item.id}
        contentContainerStyle={s.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadClips(keyword, 'refresh')} />
        }
        ListEmptyComponent={!loading ? <Text style={s.emptyText}>空空如也</Text> : null}
        renderItem={({ item }) => {
          if (item._pending) {
            const p = item as PendingClip;
            const isErr = p.status === 'error';
            return (
              <View style={[s.listItem, isErr ? {} : s.cardPending]}>
                <View style={s.listMeta}>
                  <Text style={[s.listType, isErr && { color: THEME.accent }]}>
                    {isErr ? '未能收录' : p.status === 'saving' ? '正在记录...' : '正在解读...'}
                  </Text>
                  {isErr && (
                    <>
                      <TouchableOpacity
                        onPress={() => { saveClipCore(p.tempId, p.rawText); }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text style={[s.deleteBtnText, { color: THEME.textSub }]}>重 试</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => removePending(p.tempId)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text style={s.deleteBtnText}>删 除</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
                <Text style={s.listSummary} numberOfLines={2}>{p.rawText}</Text>
              </View>
            );
          }
          const c = item as Clip;
          const p = c.parsed || {};
          return (
            <TouchableOpacity style={s.listItem} onPress={() => onDetail(c)} activeOpacity={0.5}>
              <View style={s.listMeta}>
                <Text style={s.listType}>{p.type || '未卜'}</Text>
                <Text style={s.listDate}>{new Date(c.created_at).toLocaleDateString('zh-CN').replace(/\//g, '.')}</Text>
                <TouchableOpacity
                  onPress={() => setDeleteConfirmId(c.id)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={{ marginLeft: 'auto' }}
                >
                  <Text style={s.deleteBtnText}>删 除</Text>
                </TouchableOpacity>
              </View>
              <Text style={s.listTitle} numberOfLines={1}>{p.title || '无题'}</Text>
              <Text style={s.listSummary} numberOfLines={2}>{p.summary || '...'}</Text>
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={!!deleteConfirmId} transparent animationType="fade">
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>确认抹去这条记录？</Text>
            <Text style={s.modalSub}>删除后将无法找回。</Text>
            <View style={s.modalActions}>
              <TouchableOpacity style={s.modalBtnCancel} onPress={() => setDeleteConfirmId(null)}>
                <Text style={s.modalBtnCancelText}>取 消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.modalBtnConfirm}
                onPress={() => {
                  if (deleteConfirmId) deleteClip(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
              >
                <Text style={s.modalBtnConfirmText}>抹 去</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

