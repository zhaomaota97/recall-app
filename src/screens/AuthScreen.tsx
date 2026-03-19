import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { sb } from '../supabase';
import { s, THEME } from '../styles';

export default function AuthScreen({ onLogin }: { onLogin: (user: any) => void }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email || !password) { setErrMsg('请填写邮箱与密码'); return; }
    setLoading(true); setErrMsg('');

    if (isLogin) {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      setLoading(false);
      if (error) { setErrMsg('邮箱或密码有误'); return; }
      onLogin(data.user);
    } else {
      if (password.length < 6) { setErrMsg('密码需至少 6 位'); setLoading(false); return; }
      const { error } = await sb.auth.signUp({ email: email.trim(), password });
      setLoading(false);
      if (error) { setErrMsg(error.message); return; }
      setErrMsg('已发送确认邮件，请查收');
    }
  };

  const toggleMode = () => {
    setIsLogin(!isLogin);
    setErrMsg('');
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: THEME.bg }}>
      <View style={s.authWrap}>
        <View style={s.authHeader}>
          <Text style={s.authTitle}>Recall</Text>
          <Text style={s.authSub}>{isLogin ? '读过的会忘，留着的不会。' : '初次见面，请多关照。'}</Text>
        </View>

        <View style={s.authForm}>
          <TextInput style={s.inputLine} placeholder="邮箱" placeholderTextColor={THEME.textLight} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <TextInput style={s.inputLine} placeholder="密码" placeholderTextColor={THEME.textLight} value={password} onChangeText={setPassword} secureTextEntry />
          <View style={s.errWrap}>
            {!!errMsg && <Text style={s.errText}>{errMsg}</Text>}
          </View>
        </View>

        <View style={s.authActions}>
          <TouchableOpacity style={s.btnPrimary} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color={THEME.bg} /> : <Text style={s.btnPrimaryText}>{isLogin ? '登 入' : '注 册'}</Text>}
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={s.btnToggle} onPress={toggleMode} disabled={loading}>
          <Text style={s.btnToggleText}>{isLogin ? '没有账号？去注册' : '已有账号？去登入'}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
