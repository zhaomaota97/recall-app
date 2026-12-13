import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import * as api from '../api';
import { s, THEME } from '../styles';

/**
 * 登录页：保留 Recall 原有版式（大标题 + 斜体副标题 + 下划线输入 + 黑色主按钮），
 * 只把「用户名 / 密码」换成「手机号 / 验证码」，接入统一 Logto 账号。
 */
export default function AuthScreen({ onLogin }: { onLogin: (user: api.RecallUser) => void }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [flowId, setFlowId] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const timer = useRef<any>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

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
      startCooldown(60);
    } catch (e: any) {
      setErrMsg(e?.message || '验证码发送失败');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async () => {
    const p = phone.trim();
    const c = code.trim();
    if (!/^1\d{10}$/.test(p)) { setErrMsg('请输入 11 位手机号'); return; }
    if (!/^\d{4,8}$/.test(c)) { setErrMsg('请输入收到的验证码'); return; }
    if (!flowId) { setErrMsg('请先获取验证码'); return; }
    setLoading(true); setErrMsg('');
    try {
      const user = await api.verifySmsCode(flowId, c, p);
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

        <View style={s.authForm}>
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
