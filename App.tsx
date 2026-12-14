import React, { useEffect, useState } from 'react';
import { View, StatusBar, BackHandler, Platform, AppState, AppStateStatus } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Updates from 'expo-updates';
import * as QuickActions from 'expo-quick-actions';
import { useQuickActionCallback } from 'expo-quick-actions/hooks';
import { useShareIntent } from 'expo-share-intent';
import * as Clipboard from 'expo-clipboard';

import * as api from './src/api';
import { useClipsStore, usePendingStore, useClipboardStore } from './src/store';
import { resumePendingSaves, saveClipCore } from './src/saveClip';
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
  const [screen, setScreen] = useState<ScreenType>('paste'); // 默认进首页
  const [user, setUser] = useState<any>(null);
  const [detailClip, setDetailClip] = useState<Clip | null>(null);
  const { toast, show: showToast } = useToast();

  // 任何请求遇到 401 且续期失败 → 退回登录页（避免卡在"已登录但全报错"的状态）
  useEffect(() => {
    api.onUnauthorized(() => {
      setUser(null);
      setScreen('auth');
      showToast('登录已过期，请重新登录', 'err');
    });
  }, [showToast]);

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
          if (!api.isLoggedIn()) return;
          showToast('已开始处理分享内容...', 'ok');
          // 异步保存，不阻塞界面关闭（saveClipCore 内部处理状态/落库/错误）
          saveClipCore(tempId, trimmed);
          // Android：发起请求后稍等确保网络发包，然后自动退回上一页面
          if (Platform.OS === 'android') {
            setTimeout(() => { BackHandler.exitApp(); }, 1200);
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
          if (!api.isLoggedIn()) return;
          showToast('已开始处理剪贴板...', 'ok');
          // 异步保存，不 await（saveClipCore 内部处理状态/落库/错误）
          saveClipCore(tempId, trimmed);
          // Android：发起请求后稍作停留后退回系统桌面，无需死等请求完成
          if (Platform.OS === 'android') {
            setTimeout(() => { BackHandler.exitApp(); }, 1200); // 留出 1.2 秒用于 TLS 握手及发包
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
      // 第一步：先恢复旧列表数据 + 上次未完成的待办收录队列（失败不应阻塞后续登录态判断）
      try { await useClipsStore.getState().initCache(); } catch (e) { console.log('[startup] initCache 失败', e); }
      try { await usePendingStore.getState().initPending(); } catch (e) { console.log('[startup] initPending 失败', e); }

      // 第二步：乐观登录。本地有 token 就直接进首页并续传未完成的收录；彻底没有登录态才去登录页。
      // try/catch 兜底，避免任一步抛错卡在「有内容但底部 tab 消失」的中间态。
      try {
        const u = await api.loadSession();
        if (u) {
          setUser(u);
          resumePendingSaves(); // 续传上次被中断（App 被杀）的收录保存
        } else {
          setScreen('auth');
        }
      } catch (e) {
        console.log('[startup] loadSession 失败，回退登录页', e);
        setScreen('auth');
      }

      // 第三步：从磁盘恢复「已见剪贴板」状态，不阻塞首页显示
      useClipboardStore.getState().init();

      // 第四步：后台检查热更新，不阻塞界面
      if (!__DEV__) checkUpdate();
    };

    startup();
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
            console.log('[AppState] 新内容检测 screen:', screen, 'trimmed:', trimmed?.slice(0, 20), 'lastProcessed:', lastProcessed?.slice(0, 20));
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
      {/* 安全区只在这一层处理：屏幕内部不再各自套 SafeAreaView，
          切换 tab 时就不会因为重新测量安全区把整屏抖一下 */}
      <SafeAreaView style={{ flex: 1, backgroundColor: THEME.bg }} edges={['top']}>
        <View style={{ flex: 1 }}>
          {renderScreen()}
        </View>
        {/* 内容页（记录/查阅/我）始终显示底部 tab；是否登录由 screen 切到 auth 表达，
            不再依赖 user 是否就绪——避免登录态恢复异常时 tab 凭空消失。 */}
        {screen !== 'auth' && screen !== 'detail' && screen !== 'resetPassword' && (
          <BottomNav active={screen} onChange={(s) => setScreen(s)} />
        )}
        <Toast msg={toast.msg} type={toast.type} toastKey={toast.key} onPress={toast.onPress} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}