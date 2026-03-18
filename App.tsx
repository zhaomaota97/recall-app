import React, { useEffect, useState } from 'react';
import { View, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { sb } from './src/supabase';
import { useClipsStore } from './src/store';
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

  useEffect(() => {
    sb.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) { setUser(session.user); setScreen('list'); }
    });
    const { data: { subscription } } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) { setUser(session.user); setScreen('list'); }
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
      case 'auth':   return <AuthScreen onLogin={(u) => { setUser(u); setScreen('list'); }} />;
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