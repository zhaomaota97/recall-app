import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePendingStore } from '../store';
import { s } from '../styles';
import { ScreenType } from '../types';

export default function BottomNav({ active, onChange }: { active: ScreenType; onChange: (screen: ScreenType) => void }) {
  const insets = useSafeAreaInsets();
  const { pendingClips } = usePendingStore();
  const pendingCount = Array.from(pendingClips.values()).filter(p => p.status !== 'error').length;
  const tabs: { screen: ScreenType; label: string }[] = [
    { screen: 'paste', label: '记录' },
    { screen: 'list', label: '查阅' },
    { screen: 'me', label: '我' },
  ];
  return (
    <View style={[s.nav, { paddingBottom: insets.bottom || 20 }]}>
      {tabs.map((t) => (
        <TouchableOpacity key={t.screen} style={s.navBtn} onPress={() => onChange(t.screen)}>
          <View style={{ position: 'relative', alignItems: 'center' }}>
            <Text style={[s.navText, active === t.screen && s.navTextActive]}>{t.label}</Text>
            {active === t.screen && <View style={s.navDot} />}
            {t.screen === 'paste' && pendingCount > 0 && (
              <View style={s.pendingBadge}>
                <Text style={s.pendingBadgeText}>{pendingCount}</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}
