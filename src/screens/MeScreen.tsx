import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as api from '../api';
import { s, THEME } from '../styles';

export default function MeScreen({ user, onLogout }: { user: any; onLogout: () => void }) {
  const logout = async () => {
    await api.logout();
    onLogout();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.bg }} edges={['top']}>
      <View style={s.meBody}>
        <Text style={s.meTitle}>我</Text>
        <Text style={s.meEmail}>{user?.username}</Text>
        <TouchableOpacity style={s.btnLogout} onPress={logout}>
          <Text style={s.btnLogoutText}>拂衣去</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
