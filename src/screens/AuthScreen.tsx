import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import * as api from '../api';
import { s, THEME } from '../styles';

type Mode = 'login' | 'register';

export default function AuthScreen({
  onLogin,
  initialMode = 'login',
}: {
  onLogin: (user: api.RecallUser) => void;
  initialMode?: Mode;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (next: Mode) => { setMode(next); setErrMsg(''); };

  const handleSubmit = async () => {
    const u = username.trim();
    if (!u || !password) { setErrMsg('请填写用户名与密码'); return; }
    if (mode === 'register' && password.length < 8) { setErrMsg('密码需至少 8 位'); return; }
    setLoading(true); setErrMsg('');
    try {
      const user = mode === 'login' ? await api.login(u, password) : await api.register(u, password);
      setLoading(false);
      onLogin(user);
    } catch (e: any) {
      setLoading(false);
      setErrMsg(e?.message || (mode === 'login' ? '用户名或密码有误' : '注册失败'));
    }
  };

  const subTitle = mode === 'login' ? '读过的会忘，留着的不会。' : '初次见面，请多关照。';

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: THEME.bg }}>
      <View style={s.authWrap}>
        <View style={s.authHeader}>
          <Text style={s.authTitle}>Recall</Text>
          <Text style={s.authSub}>{subTitle}</Text>
        </View>

        <View style={s.authForm}>
          <TextInput style={s.inputLine} placeholder="用户名" placeholderTextColor={THEME.textLight} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
          <TextInput style={s.inputLine} placeholder="密码" placeholderTextColor={THEME.textLight} value={password} onChangeText={setPassword} secureTextEntry />
          <View style={s.errWrap}>
            {!!errMsg && <Text style={s.errText}>{errMsg}</Text>}
          </View>
        </View>

        <View style={s.authActions}>
          <TouchableOpacity style={s.btnPrimary} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color={THEME.bg} /> : (
              <Text style={s.btnPrimaryText}>{mode === 'login' ? '登 入' : '注 册'}</Text>
            )}
          </TouchableOpacity>
        </View>

        {mode === 'login' ? (
          <TouchableOpacity style={s.btnToggle} onPress={() => switchMode('register')} disabled={loading}>
            <Text style={s.btnToggleText}>没有账号？去注册</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={s.btnToggle} onPress={() => switchMode('login')} disabled={loading}>
            <Text style={s.btnToggleText}>已有账号？去登入</Text>
          </TouchableOpacity>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
