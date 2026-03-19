import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { sb } from '../supabase';
import { s, THEME } from '../styles';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

export default function AuthScreen({
  onLogin,
  initialMode = 'login',
  onResetDone,
}: {
  onLogin: (user: any) => void;
  initialMode?: Mode;
  onResetDone?: () => void;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (next: Mode) => { setMode(next); setErrMsg(''); };

  const handleSubmit = async () => {
    if (mode === 'reset') {
      if (!password) { setErrMsg('请输入新密码'); return; }
      if (password.length < 6) { setErrMsg('密码需至少 6 位'); return; }
      setLoading(true); setErrMsg('');
      const { error } = await sb.auth.updateUser({ password });
      setLoading(false);
      if (error) { setErrMsg('更新失败：' + error.message); return; }
      setErrMsg('密码已更新');
      setTimeout(() => onResetDone?.(), 1200);
      return;
    }

    if (mode === 'forgot') {
      if (!email) { setErrMsg('请输入邮箱'); return; }
      setLoading(true); setErrMsg('');
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: 'recallapp://callback',
      });
      setLoading(false);
      if (error) { setErrMsg('发送失败，请检查邮箱是否正确'); return; }
      setErrMsg('重置密码邮件已发送，请查收');
      return;
    }

    if (!email || !password) { setErrMsg('请填写邮箱与密码'); return; }
    setLoading(true); setErrMsg('');

    if (mode === 'login') {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      setLoading(false);
      if (error) { setErrMsg('邮箱或密码有误'); return; }
      onLogin(data.user);
    } else {
      if (password.length < 6) { setErrMsg('密码需至少 6 位'); setLoading(false); return; }
      const { data: signUpData, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: 'recallapp://callback' },
      });
      setLoading(false);
      if (error) { setErrMsg(error.message); return; }
      if (signUpData.user?.identities?.length === 0) {
        setErrMsg('该邮箱已注册，请直接登入');
        return;
      }
      setErrMsg('确认邮件已发送，请查收后完成验证');
    }
  };

  const subTitle = mode === 'login' ? '读过的会忘，留着的不会。'
    : mode === 'register' ? '初次见面，请多关照。'
    : mode === 'reset' ? '请设置你的新密码。'
    : '输入邮箱，我们将发送重置链接。';

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: THEME.bg }}>
      <View style={s.authWrap}>
        <View style={s.authHeader}>
          <Text style={s.authTitle}>Recall</Text>
          <Text style={s.authSub}>{subTitle}</Text>
        </View>

        <View style={s.authForm}>
          {mode !== 'reset' && (
            <TextInput style={s.inputLine} placeholder="邮箱" placeholderTextColor={THEME.textLight} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          )}
          {mode !== 'forgot' && (
            <TextInput style={s.inputLine} placeholder={mode === 'reset' ? '新密码' : '密码'} placeholderTextColor={THEME.textLight} value={password} onChangeText={setPassword} secureTextEntry />
          )}
          <View style={s.errWrap}>
            {!!errMsg && <Text style={[s.errText, (errMsg.includes('已发送') || errMsg.includes('已注册') || errMsg.includes('已更新')) ? { color: THEME.textSub } : null]}>{errMsg}</Text>}
          </View>
        </View>

        <View style={s.authActions}>
          <TouchableOpacity style={s.btnPrimary} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color={THEME.bg} /> : (
              <Text style={s.btnPrimaryText}>
                {mode === 'login' ? '登 入' : mode === 'register' ? '注 册' : mode === 'reset' ? '确认修改' : '发送重置邮件'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {mode === 'login' && (
          <>
            <TouchableOpacity style={s.btnToggle} onPress={() => switchMode('register')} disabled={loading}>
              <Text style={s.btnToggleText}>没有账号？去注册</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btnToggle, { marginTop: 8 }]} onPress={() => switchMode('forgot')} disabled={loading}>
              <Text style={s.btnToggleText}>忘记密码？</Text>
            </TouchableOpacity>
          </>
        )}
        {mode === 'register' && (
          <TouchableOpacity style={s.btnToggle} onPress={() => switchMode('login')} disabled={loading}>
            <Text style={s.btnToggleText}>已有账号？去登入</Text>
          </TouchableOpacity>
        )}
        {mode === 'forgot' && (
          <TouchableOpacity style={s.btnToggle} onPress={() => switchMode('login')} disabled={loading}>
            <Text style={s.btnToggleText}>返回登入</Text>
          </TouchableOpacity>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
