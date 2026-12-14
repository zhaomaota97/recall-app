import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import * as api from '../api';
import { loadLastLogin, saveLastPhone, saveLastIdentifier } from '../lastLogin';
import { s, THEME } from '../styles';

/**
 * 登录页：保留 Recall 原有版式（大标题 + 斜体副标题 + 下划线输入 + 黑色主按钮）。
 * 两种登录方式，与 Web 端 Logto 一致：手机验证码 / 账号密码。
 */
export default function AuthScreen({ onLogin }: { onLogin: (user: api.RecallUser) => void }) {
  const [mode, setMode] = useState<'code' | 'password'>('code');

  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [flowId, setFlowId] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);

  const [identifier, setIdentifier] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const timer = useRef<any>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  // 回填上次用过的手机号 / 账号
  useEffect(() => {
    let alive = true;
    loadLastLogin().then((v) => {
      if (!alive) return;
      if (v.phone) setPhone(v.phone);
      if (v.identifier) setIdentifier(v.identifier);
    });
    return () => { alive = false; };
  }, []);

  const startCooldown = (sec = 60) => {
    setCooldown(sec);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) { clearInterval(timer.current); timer.current = null; return 0; }
        return c - 1;
      });
    }, 1000);
  };

  const handleSendCode = async () => {
    const p = phone.trim();
    if (!/^1\d{10}$/.test(p)) { setErrMsg('请输入 11 位手机号'); return; }
    setSending(true); setErrMsg('');
    try {
      const r = await api.sendSmsCode(p);
      setFlowId(r.flowId);
      saveLastPhone(p);
      startCooldown(60);
    } catch (e: any) {
      setErrMsg(e?.message || '验证码发送失败');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async () => {
    setErrMsg('');

    if (mode === 'code') {
      const p = phone.trim();
      const c = code.trim();
      if (!/^1\d{10}$/.test(p)) { setErrMsg('请输入 11 位手机号'); return; }
      if (!/^\d{4,8}$/.test(c)) { setErrMsg('请输入收到的验证码'); return; }
      if (!flowId) { setErrMsg('请先获取验证码'); return; }
      setLoading(true);
      try {
        const user = await api.verifySmsCode(flowId, c, p);
        saveLastPhone(p);
        setLoading(false);
        onLogin(user);
      } catch (e: any) {
        setLoading(false);
        setErrMsg(e?.message || '登录失败');
      }
      return;
    }

    if (!identifier.trim()) { setErrMsg('请输入账号'); return; }
    if (!password) { setErrMsg('请输入密码'); return; }
    setLoading(true);
    try {
      const user = await api.loginWithPassword(identifier.trim(), password);
      saveLastIdentifier(identifier.trim());
      setLoading(false);
      onLogin(user);
    } catch (e: any) {
      setLoading(false);
      setErrMsg(e?.message || '登录失败');
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: THEME.bg }}>
      <View style={s.authWrap}>
        <View style={s.authHeader}>
          <Text style={s.authTitle}>Recall</Text>
          <Text style={s.authSub}>读过的会忘，留着的不会。</Text>
        </View>

        <View style={{ flexDirection: 'row', marginBottom: 6 }}>
          {([
            { key: 'code', label: '验证码' },
            { key: 'password', label: '账号密码' },
          ] as const).map((tab) => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => { setMode(tab.key); setErrMsg(''); }}
              style={{ marginRight: 22, paddingBottom: 6 }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '700',
                  color: mode === tab.key ? THEME.textMain : THEME.textLight,
                  borderBottomWidth: mode === tab.key ? 2 : 0,
                  borderBottomColor: THEME.textMain,
                  paddingBottom: 4,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={s.authForm}>
          {mode === 'code' ? (
            <>
              <TextInput
                style={s.inputLine}
                placeholder="手机号"
                placeholderTextColor={THEME.textLight}
                value={phone}
                onChangeText={(v) => setPhone(v.replace(/[^\d]/g, '').slice(0, 11))}
                keyboardType="phone-pad"
                maxLength={11}
                autoCorrect={false}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TextInput
                  style={[s.inputLine, { flex: 1 }]}
                  placeholder="验证码"
                  placeholderTextColor={THEME.textLight}
                  value={code}
                  onChangeText={(v) => setCode(v.replace(/[^\d]/g, '').slice(0, 8))}
                  keyboardType="number-pad"
                  maxLength={8}
                  autoCorrect={false}
                />
                <TouchableOpacity onPress={handleSendCode} disabled={sending || cooldown > 0}>
                  <Text style={{ marginLeft: 14, color: cooldown > 0 ? THEME.textLight : THEME.textMain, fontSize: 13, fontWeight: '600' }}>
                    {sending ? '发送中…' : cooldown > 0 ? `${cooldown}s 后重发` : '获取验证码'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <TextInput
                style={s.inputLine}
                placeholder="用户名或手机号"
                placeholderTextColor={THEME.textLight}
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TextInput
                  style={[s.inputLine, { flex: 1 }]}
                  placeholder="密码"
                  placeholderTextColor={THEME.textLight}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Text style={{ marginLeft: 12, fontSize: 13, fontWeight: '600', color: showPassword ? THEME.textMain : THEME.textLight }}>
                    {showPassword ? '隐藏' : '显示'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          <View style={s.errWrap}>
            {!!errMsg && <Text style={s.errText}>{errMsg}</Text>}
          </View>
        </View>

        <View style={s.authActions}>
          <TouchableOpacity style={s.btnPrimary} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color={THEME.bg} /> : (
              <Text style={s.btnPrimaryText}>登 入</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={{ textAlign: 'center', marginTop: 16, fontSize: 12, color: THEME.textLight }}>
          与 focus.beer 其他应用共用同一套账号
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}
