import React, { useEffect, useState } from 'react';
import { View, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Updates from 'expo-updates';
import * as QuickActions from 'expo-quick-actions';
import { useQuickActionCallback } from 'expo-quick-actions/hooks';
import { useShareIntent } from 'expo-share-intent';
import * as Clipboard from 'expo-clipboard';

import { sb, SUPABASE_URL } from './src/supabase';
import { useClipsStore, usePendingStore, useClipboardStore } from './src/store';
import { THEME } from './src/styles';
import { ScreenType, Clip } from './src/types';

import { Toast, useToast } from './src/components/Toast';
import BottomNav from './src/components/BottomNav';
import AuthScreen from './src/screens/AuthScreen';
import PasteScreen from './src/screens/PasteScreen';
import ListScreen from './src/screens/ListScreen';
import DetailScreen from './src/screens/DetailScreen';
import MeScreen from './src/screens/MeScreen';

export default function App() {
  const [screen, setScreen] = useState<ScreenType>('auth');
  const [user, setUser] = useState<any>(null);
  const [detailClip, setDetailClip] = useState<Clip | null>(null);
  const { toast, show: showToast } = useToast();

  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();

  // 监听其他 App 发送过来的“分享内容”
  useEffect(() => {
    if (hasShareIntent && user && shareIntent) {
      // 提取分享过来的文本或网页链接
      const sharedText = shareIntent.text ?? shareIntent.webUrl ?? '';
      const trimmed = sharedText.trim();
      
      if (trimmed) {
        // 设置到 store 防止进入 PasteScreen 时重复提示
        useClipboardStore.getState().setLastProcessedText(trimmed);
        
        // 自动完成云端保存流程
        const doShareSave = async () => {
          const tempId = Date.now().toString();
          usePendingStore.getState().addPending(tempId, trimmed);
          
          try {
            const { data: { session } } = await sb.auth.getSession();
            if (!session) return;
            
            usePendingStore.getState().updateStatus(tempId, 'saving');
            showToast('正在收录分享内容...', 'ok');

            const res = await fetch(`${SUPABASE_URL}/functions/v1/parse-and-save`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
              body: JSON.stringify({ text: trimmed }),
            });

            const result = await res.json();
            if (!res.ok) throw new Error(result.error);
            
            usePendingStore.getState().removePending(tempId);
            if (result.clip) useClipsStore.getState().prependClip(result.clip);
            showToast('「' + (result.clip?.parsed?.title || '新内容') + '」已收录', 'ok');
            
          } catch (e: any) {
            usePendingStore.getState().updateStatus(tempId, 'error', e.message);
            showToast('分享内容收录失败', 'err');
          }
        };
        
        doShareSave();
        setScreen('list'); // 留在一个合适的页面查看结果
      }
      
      resetShareIntent(); // 消费完毕后重置，防止回到 App 就触发循环
    }
  }, [hasShareIntent, shareIntent, user]);

  // 快捷菜单：初始化选项
  useEffect(() => {
    QuickActions.setItems([
      {
        title: '一键收录',
        subtitle: '自动抓取剪贴板',
        id: 'save_clipboard',
        icon: 'compose',
      },
    ]);
  }, []);

  // 快捷菜单：监听点击动作并执行
  useQuickActionCallback((action) => {
    if (action.id === 'save_clipboard' && user) {
      const doQuickSave = async () => {
        try {
          const text = await Clipboard.getStringAsync();
          const trimmed = text?.trim();
          if (!trimmed) { showToast('剪贴板为空', 'err'); return; }

          // 设置到 store 防止进入 PasteScreen 时重复提示
          useClipboardStore.getState().setLastProcessedText(trimmed);
          setScreen('paste'); // 切到对应页面展示动效

          const tempId = Date.now().toString();
          usePendingStore.getState().addPending(tempId, trimmed);
          
          const { data: { session } } = await sb.auth.getSession();
          if (!session) return;
          usePendingStore.getState().updateStatus(tempId, 'saving');

          const res = await fetch(`${SUPABASE_URL}/functions/v1/parse-and-save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
            body: JSON.stringify({ text: trimmed }),
          });

          const result = await res.json();
          if (!res.ok) throw new Error(result.error);
          
          usePendingStore.getState().removePending(tempId);
          if (result.clip) useClipsStore.getState().prependClip(result.clip);
          showToast('「' + (result.clip?.parsed?.title || '新内容') + '」已收录', 'ok');
          
        } catch (e: any) {
          showToast('一键收录失败', 'err');
        }
      };
      
      doQuickSave();
    }
  });

  useEffect(() => {
    async function checkUpdate() {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          showToast('正在下载新版本...', 'ok');
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch (error) {
        console.log('Error fetching latest Expo update:', error);
      }
    }
    // 非开发环境下才检查热更新
    if (!__DEV__) {
      checkUpdate();
    }

    sb.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) { setUser(session.user); setScreen('paste'); }
    });
    const { data: { subscription } } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) { setUser(session.user); setScreen('paste'); }
      else { setUser(null); setScreen('auth'); useClipsStore.getState().reset(); }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleDetail = (clip: Clip) => {
    setDetailClip(clip);
    setScreen('detail');
  };

  const renderScreen = () => {
    switch (screen) {
      case 'auth':   return <AuthScreen onLogin={(u) => { setUser(u); setScreen('paste'); }} />;
      case 'paste':  return <PasteScreen showToast={showToast} onNavigateToDetail={handleDetail} />;
      case 'list':   return <ListScreen onDetail={handleDetail} showToast={showToast} />;
      case 'detail': return detailClip ? <DetailScreen clip={detailClip} onBack={() => setScreen('list')} /> : null;
      case 'me':     return <MeScreen user={user} onLogout={() => { setUser(null); setScreen('auth'); }} />;
    }
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />
      <View style={{ flex: 1, backgroundColor: THEME.bg }}>
        {renderScreen()}
        {user && screen !== 'auth' && screen !== 'detail' && (
          <BottomNav active={screen} onChange={(s) => setScreen(s)} />
        )}
        <Toast msg={toast.msg} type={toast.type} toastKey={toast.key} onPress={toast.onPress} />
      </View>
    </SafeAreaProvider>
  );
}