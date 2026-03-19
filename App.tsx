import React, { useEffect, useState } from 'react';
import { View, StatusBar, BackHandler, Platform, AppState, AppStateStatus } from 'react-native';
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
            showToast('已开始处理分享内容...', 'ok');

            // 异步请求，不阻塞界面关闭
            fetch(`${SUPABASE_URL}/functions/v1/parse-and-save`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
              body: JSON.stringify({ text: trimmed }),
            }).then(async (res) => {
              const result = await res.json();
              if (res.ok && result.clip) {
                usePendingStore.getState().removePending(tempId);
                useClipsStore.getState().prependClip(result.clip);
              } else {
                usePendingStore.getState().updateStatus(tempId, 'error', result?.error || '请求失败');
              }
            }).catch(e => {
              usePendingStore.getState().updateStatus(tempId, 'error', e.message);
            });
            
            // 如果是 Android，发起请求后稍等确保网络发包，然后自动退回上一页面
            if (Platform.OS === 'android') {
              setTimeout(() => {
                BackHandler.exitApp();
              }, 1200); 
            }
            
          } catch (e: any) {
            usePendingStore.getState().updateStatus(tempId, 'error', e.message);
            showToast('分享内容收录失败', 'err');
          }
        };
        
        doShareSave();
        setScreen('paste'); // 留在一个合适的页面查看结果
      }
      
      resetShareIntent(); // 消费完毕后重置，防止回到 App 就触发循环
    }
  }, [hasShareIntent, shareIntent, user]);

  // 快捷菜单：初始化选项
  useEffect(() => {
    QuickActions.setItems([
      {
        title: '存一条',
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
          showToast('已开始处理剪贴板...', 'ok');

          // 异步网络请求，不 await 其响应
          fetch(`${SUPABASE_URL}/functions/v1/parse-and-save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
            body: JSON.stringify({ text: trimmed }),
          }).then(async (res) => {
            const result = await res.json();
            if (res.ok && result.clip) {
              usePendingStore.getState().removePending(tempId);
              useClipsStore.getState().prependClip(result.clip);
            } else {
              usePendingStore.getState().updateStatus(tempId, 'error', result?.error || '请求失败');
            }
          }).catch(e => {
            usePendingStore.getState().updateStatus(tempId, 'error', e.message);
          });
          
          // 如果是 Android，发起请求后稍作停留后退回系统桌面，无需死等请求完成
          if (Platform.OS === 'android') {
            setTimeout(() => {
              BackHandler.exitApp();
            }, 1200); // 留出 1.2 秒时间用于网络 TLS 握手及发包
          }
          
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

    const startup = async () => {
      // 第一步：从磁盘恢复「已见剪贴板」状态（~5ms），必须在 PasteScreen 挂载前完成
      await useClipboardStore.getState().init();

      // 第二步：检查登录态（决定何时挂载 PasteScreen）
      const { data: { session } } = await sb.auth.getSession();
      if (session?.user) { setUser(session.user); setScreen('paste'); }

      // 第三步：后台检查热更新，不阻塞界面
      if (!__DEV__) checkUpdate();
    };

    startup();

    const { data: { subscription } } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) { setUser(session.user); setScreen('paste'); }
      else { setUser(null); setScreen('auth'); useClipsStore.getState().reset(); }
    });
    return () => subscription.unsubscribe();
  }, []);

  // 全局的 AppState 监听，主要处理前后台切换时，如有新剪贴板痕迹，自动跳转到 PasteScreen 触发弹出
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active' && user && screen !== 'auth') {
        try {
          const text = await Clipboard.getStringAsync();
          const trimmed = text?.trim();
          const lastProcessed = useClipboardStore.getState().lastProcessedText;
          if (trimmed && trimmed !== lastProcessed) {
            if (screen === 'paste') {
              // 已在记录页：通过更新 store 触发 PasteScreen 内部重新检测
              useClipboardStore.getState().triggerCheck();
            } else {
              setScreen('paste');
            }
          }
        } catch (e) {
          console.log('获取剪贴板失败', e);
        }
      }
    };
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, [user, screen]);

  const handleDetail = (clip: Clip) => {
    setDetailClip(clip);
    setScreen('detail');
    // 跳转详情时主动清理 Toast 避免在详情页还能看到
    showToast('', 'ok');
  };

  const renderScreen = () => {
    switch (screen) {
      case 'auth':   return <AuthScreen onLogin={(u) => { setUser(u); setScreen('paste'); }} />;
      case 'paste':  return <PasteScreen showToast={showToast} onNavigateToDetail={handleDetail} />;
      case 'list':   return <ListScreen onDetail={handleDetail} showToast={showToast} />;
      case 'detail': return detailClip ? <DetailScreen clip={detailClip} onBack={() => setScreen('list')} showToast={showToast} /> : null;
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