import React, { useEffect, useState } from 'react';
import { View, StatusBar, BackHandler, Platform, AppState, AppStateStatus, Linking } from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Updates from 'expo-updates';
import * as QuickActions from 'expo-quick-actions';
import { useQuickActionCallback } from 'expo-quick-actions/hooks';
import { useShareIntent } from 'expo-share-intent';
import * as Clipboard from 'expo-clipboard';

import { sb, SUPABASE_URL } from './src/supabase';
import { useClipsStore, usePendingStore, useClipboardStore } from './src/store';
import { resumePendingSaves } from './src/saveClip';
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
  const isRecovery = React.useRef(false);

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

    const handleDeepLink = async (url: string | null) => {
      if (!url) return;

      const parsed = ExpoLinking.parse(url);

      // PKCE flow：code 在 query params 里
      const code = parsed.queryParams?.code as string | undefined;
      if (code) {
        await sb.auth.exchangeCodeForSession(code).catch(e => console.log('[DeepLink] PKCE error:', e));
        return;
      }

      // Implicit flow：access_token / refresh_token 在 hash 里
      const hashIndex = url.indexOf('#');
      if (hashIndex !== -1) {
        const params = Object.fromEntries(new URLSearchParams(url.slice(hashIndex + 1)));
        if (params.access_token && params.refresh_token) {
          const { error } = await sb.auth.setSession({
            access_token: params.access_token,
            refresh_token: params.refresh_token,
          });
          if (!error && params.type === 'recovery') {
            // Implicit flow 下 PASSWORD_RECOVERY 事件不触发，手动处理
            isRecovery.current = true;
            setUser((await sb.auth.getUser()).data.user);
            setScreen('resetPassword');
          }
        }
      }
    };

    const startup = async () => {
      // 第一步：先恢复旧列表数据 + 上次未完成的待办收录队列（失败不应阻塞后续登录态判断）
      try { await useClipsStore.getState().initCache(); } catch (e) { console.log('[startup] initCache 失败', e); }
      try { await usePendingStore.getState().initPending(); } catch (e) { console.log('[startup] initPending 失败', e); }

      // 第二步：乐观登录判断。本地有会话就直接进首页（即使 access_token 已过期，
      // autoRefreshToken 会在后台刷新），数据本就是用户自己的；只有彻底没有会话
      //（首次安装 / 从未登录 / 已登出）才去登录页。这是初始登录态的唯一权威判断。
      // 必须 try/catch：否则任一步抛错会中断 startup，停在默认 paste 页且 user 为 null，
      // 表现为「有内容但底部 tab 消失」。出错时回退登录页给出确定状态。
      try {
        const { data: { session } } = await sb.auth.getSession();
        if (session?.user) {
          setUser(session.user);
          // 续传上次被中断（App 被杀）的收录保存，避免分享/快捷收录时丢数据
          resumePendingSaves();
        } else {
          setScreen('auth');
        }
      } catch (e) {
        console.log('[startup] getSession 失败，回退登录页', e);
        setScreen('auth');
      }

      // 第三步：从磁盘恢复「已见剪贴板」状态，不阻塞首页显示
      useClipboardStore.getState().init();

      // 第四步：处理冷启动深链接（邮件验证 / 密码重置），结果由 onAuthStateChange 回调处理
      const initialUrl = await Linking.getInitialURL();
      await handleDeepLink(initialUrl);

      // 第五步：后台检查热更新，不阻塞界面
      if (!__DEV__) checkUpdate();
    };

    startup();

    // 热链接：App 已在前台时收到深链接
    const linkingSub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));

    const { data: { subscription } } = sb.auth.onAuthStateChange((_event, session) => {
      if (_event === 'PASSWORD_RECOVERY') {
        isRecovery.current = true;
        setUser(session?.user ?? null);
        setScreen('resetPassword');
        return;
      }
      if (_event === 'SIGNED_IN' && isRecovery.current) {
        // 紧跟在 PASSWORD_RECOVERY 后面的 SIGNED_IN，忽略掉，不跳转主页
        return;
      }
      if (_event === 'SIGNED_OUT') {
        // 只有「明确登出」或 refresh_token 彻底失效才回登录页
        setUser(null); setScreen('auth'); useClipsStore.getState().reset();
        return;
      }
      if (session?.user) {
        setUser(session.user);
        // 仅真正登录(SIGNED_IN)时跳首页；token 刷新 / 初始恢复(INITIAL_SESSION)等
        // 不打断用户当前所在页面
        if (_event === 'SIGNED_IN') setScreen('paste');
      }
      // 其余带 null session 的事件（如启动时的 INITIAL_SESSION(null)）一律忽略，
      // 不据此踢回登录页——是否登录由 startup() 的 getSession() 权威判断
    });
    return () => { subscription.unsubscribe(); linkingSub.remove(); };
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
      case 'resetPassword': return <AuthScreen initialMode="reset" onLogin={(u) => { setUser(u); setScreen('paste'); }} onResetDone={() => { isRecovery.current = false; setScreen('paste'); }} />;
    }
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />
      <View style={{ flex: 1, backgroundColor: THEME.bg }}>
        {renderScreen()}
        {/* 内容页（记录/查阅/我）始终显示底部 tab；是否登录由 screen 切到 auth 表达，
            不再依赖 user 是否就绪——避免登录态恢复异常时 tab 凭空消失。 */}
        {screen !== 'auth' && screen !== 'detail' && screen !== 'resetPassword' && (
          <BottomNav active={screen} onChange={(s) => setScreen(s)} />
        )}
        <Toast msg={toast.msg} type={toast.type} toastKey={toast.key} onPress={toast.onPress} />
      </View>
    </SafeAreaProvider>
  );
}