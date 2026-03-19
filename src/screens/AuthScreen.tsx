import React, { useState, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { sb } from '../supabase';
import { s, THEME } from '../styles';

type Step = 'email' | 'otp';

export default function AuthScreen({ onLogin }: { onLogin: (user: any) => void }) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCountdown = () => {
    setCountdown(60);
    timerRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(timerRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleSendOtp = async () => {
    if (!email.trim()) { setErrMsg('请填写邮箱'); return; }
    setLoading(true); setErrMsg(''); setInfoMsg('');
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    setLoading(false);
    if (error) { setErrMsg('发送失败：' + error.message); return; }
    setStep('otp');
    setInfoMsg('验证码已发送，请查收邮件');
    startCountdown();
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) { setErrMsg('请填写验证码'); return; }
    setLoading(true); setErrMsg('');
    const { data, error } = await sb.auth.verifyOtp({
      email: email.trim(),
      token: otp.trim(),
      type: 'email',
    });
    setLoading(false);
    if (error) { setErrMsg('验证码有误或已过期'); return; }
    onLogin(data.user);
  };

  const handleResend = () => {
    setOtp(''); setErrMsg(''); setInfoMsg('');
    handleSendOtp();
  };

  const handleBack = () => {
    setStep('email'); setOtp(''); setErrMsg(''); setInfoMsg('');
    if (timerRef.current) clearInterval(timerRef.current);
    setCountdown(0);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: THEME.bg }}>
      <View style={s.authWrap}>
        <View style={s.authHeader}>
          <Text style={s.authTitle}>Recall</Text>
          <Text style={s.authSub}>{step === 'email' ? '读过的会忘，留着的不会。' : '验证码已发至你的邮箱。'}</Text>
        </View>

        <View style={s.authForm}>
          {step === 'email' ? (
            <TextInput
              style={s.inputLine}
              placeholder="邮箱"
              placeholderTextColor={THEME.textLight}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          ) : (
            <TextInput
              style={s.inputLine}
              placeholder="8 位验证码"
              placeholderTextColor={THEME.textLight}
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              maxLength={8}
              autoFocus
            />
          )}
          <View style={s.errWrap}>
            {!!errMsg && <Text style={s.errText}>{errMsg}</Text>}
            {!errMsg && !!infoMsg && <Text style={[s.errText, { color: THEME.textSub }]}>{infoMsg}</Text>}
          </View>
        </View>

        <View style={s.authActions}>
          {step === 'email' ? (
            <TouchableOpacity style={s.btnPrimary} onPress={handleSendOtp} disabled={loading}>
              {loading ? <ActivityIndicator color={THEME.bg} /> : <Text style={s.btnPrimaryText}>获取验证码</Text>}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={s.btnPrimary} onPress={handleVerifyOtp} disabled={loading}>
              {loading ? <ActivityIndicator color={THEME.bg} /> : <Text style={s.btnPrimaryText}>验 证 登 入</Text>}
            </TouchableOpacity>
          )}
        </View>

        {step === 'otp' && (
          <View style={{ alignItems: 'center', marginTop: 24, gap: 12 }}>
            <TouchableOpacity style={s.btnToggle} onPress={handleResend} disabled={loading || countdown > 0}>
              <Text style={[s.btnToggleText, countdown > 0 && { color: THEME.textLight }]}>
                {countdown > 0 ? `重新发送 (${countdown}s)` : '重新发送验证码'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.btnToggle} onPress={handleBack} disabled={loading}>
              <Text style={s.btnToggleText}>修改邮箱</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
