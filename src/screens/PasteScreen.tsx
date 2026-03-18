import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, AppState, Animated, StyleSheet, TextInput, Keyboard, TouchableWithoutFeedback, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { sb, SUPABASE_URL } from '../supabase';
import { usePendingStore, useClipsStore, useClipboardStore } from '../store';
import { Clip } from '../types';
import { THEME } from '../styles';

export default function PasteScreen({
  showToast,
  onNavigateToDetail,
}: {
  showToast: (m: string, t?: 'ok' | 'err', onPress?: () => void) => void;
  onNavigateToDetail: (clip: Clip) => void;
}) {
  const { addPending, updateStatus, removePending } = usePendingStore();
  const { prependClip } = useClipsStore();
  const { lastProcessedText, setLastProcessedText } = useClipboardStore();

  const [detectedText, setDetectedText] = useState<string | null>(null);
  const detectedTextRef = useRef<string | null>(null);
  const [inputText, setInputText] = useState('');
  
  const slideAnim = useRef(new Animated.Value(100)).current; 
  const opacityAnim = useRef(new Animated.Value(0)).current;

  // 保持 ref 与 state 同步
  useEffect(() => {
    detectedTextRef.current = detectedText;
  }, [detectedText]);

  // 组件卸载时（如：切到别的界面），如果卡片还在，视为“暂不”
  useEffect(() => {
    return () => {
      if (detectedTextRef.current) {
        useClipboardStore.getState().setLastProcessedText(detectedTextRef.current);
      }
    };
  }, []);

  const showCard = (text: string) => {
    setDetectedText(text);
    Animated.parallel([
      Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 40, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 300, useNativeDriver: true })
    ]).start();
  };

  // ─── 核心逻辑：嗅探剪贴板 ──────────────────────────────────────
  const checkClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      const trimmed = text?.trim();
      
      // 如果有内容，且和上次处理过的不一样，才触发提示
      if (trimmed && trimmed !== useClipboardStore.getState().lastProcessedText) {
        showCard(trimmed);
      }
    } catch (e) {
      console.log('读取剪贴板失败', e);
    }
  };

  // 监听 App 从后台切回前台
  useEffect(() => {
    checkClipboard(); // 首次加载时检查一次
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        checkClipboard();
      }
    });
    return () => subscription.remove();
  }, [lastProcessedText]);

  // ─── 核心逻辑：执行保存 ────────────────────────────────────────
  const executeSave = async (textToSave: string, isFromClipboard = true) => {
    const trimmed = textToSave.trim();
    if (!trimmed) return;

    if (isFromClipboard) {
      setLastProcessedText(trimmed);
      hideCard();
    } else {
      setInputText('');
      Keyboard.dismiss();
    }

    const tempId = Date.now().toString();
    addPending(tempId, trimmed);

    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) throw new Error('未登录');
      updateStatus(tempId, 'saving');

      const res = await fetch(`${SUPABASE_URL}/functions/v1/parse-and-save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
        body: JSON.stringify({ text: trimmed }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || '请求失败');
      
      removePending(tempId);
      if (result.clip) prependClip(result.clip);
      const title = result.clip?.parsed?.title || '新内容';
      showToast('「' + title + '」', 'ok', result.clip ? () => onNavigateToDetail(result.clip) : undefined);
    } catch (e: any) {
      updateStatus(tempId, 'error', e.message);
      showToast('记录不成功', 'err');
    }
  };

  // ─── 交互动作 ─────────────────────────────────────────────────
  const hideCard = () => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 100, duration: 250, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 0, duration: 200, useNativeDriver: true })
    ]).start(() => setDetectedText(null));
  };

  const handleIgnore = () => {
    if (detectedText) setLastProcessedText(detectedText);
    hideCard();
  };

  const handleManualExtract = async () => {
    const text = await Clipboard.getStringAsync();
    const trimmed = text?.trim();
    if (!trimmed) {
      showToast('剪贴板空空如也', 'err');
      return;
    }
    // 手动点击时，允许弹出卡片让用户决定
    showCard(trimmed);
  };
  
  const handleManualSubmit = () => {
    if (!inputText.trim()) {
      showToast('写点什么再存吧', 'err');
      return;
    }
    executeSave(inputText, false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.bg }} edges={['top']}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={localStyles.centerContainer}>
            <View style={localStyles.inputContainer}>
              <TextInput
                style={localStyles.input}
                placeholder="读过的会忘，留着的不会"
                placeholderTextColor={THEME.textLight}
                multiline
                value={inputText}
                onChangeText={setInputText}
              />
            </View>

            <TouchableOpacity style={localStyles.extractBtn} onPress={handleManualSubmit} activeOpacity={0.6}>
              <Text style={localStyles.extractBtnText}>存一条</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleManualExtract} activeOpacity={0.6}>
              <Text style={localStyles.extractHintLink}>从剪贴板提取</Text>
            </TouchableOpacity>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      {/* 底部优雅滑出的嗅探卡片 */}
      {detectedText && (
        <Animated.View 
          style={[
            localStyles.sniffCard, 
            { transform: [{ translateY: slideAnim }], opacity: opacityAnim }
          ]}
        >
          <Text style={localStyles.cardTitle}>发现新痕迹</Text>
          <Text style={localStyles.cardText} numberOfLines={2}>{detectedText}</Text>
          
          <View style={localStyles.cardActions}>
            <TouchableOpacity onPress={handleIgnore} style={localStyles.actionBtn} hitSlop={{top:10, bottom:10, left:10, right:10}}>
              <Text style={localStyles.actionIgnore}>暂不</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => executeSave(detectedText, true)} style={localStyles.actionBtn} hitSlop={{top:10, bottom:10, left:10, right:10}}>
              <Text style={localStyles.actionSave}>收录</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const localStyles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 60,
    paddingHorizontal: 24,
  },
  inputContainer: {
    width: "100%",
    minHeight: 120,
    maxHeight: 200,
    marginBottom: 32,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: THEME.border,
    backgroundColor: THEME.bg,
    padding: 16,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: THEME.textMain,
    lineHeight: 24,
    textAlignVertical: 'top',
  },
  extractBtn: {
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: THEME.textMain,
    borderRadius: 0,
    marginBottom: 24,
  },
  extractBtnText: {
    fontSize: 16,
    color: THEME.textMain,
    letterSpacing: 4,
    fontWeight: '400',
  },
  extractHintLink: {
    fontSize: 12,
    color: THEME.textLight,
    letterSpacing: 2,
    textDecorationLine: 'underline',
  },
  
  // 嗅探卡片
  sniffCard: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    right: 24,
    backgroundColor: THEME.bg,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: THEME.border,
  },
  cardTitle: {
    fontSize: 12,
    color: THEME.accent,
    letterSpacing: 2,
    marginBottom: 12,
  },
  cardText: {
    fontSize: 15,
    color: THEME.textSub,
    lineHeight: 24,
    marginBottom: 24,
    fontStyle: 'italic',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 32,
  },
  actionBtn: {
    paddingVertical: 4,
  },
  actionIgnore: {
    fontSize: 14,
    color: THEME.textLight,
    letterSpacing: 2,
  },
  actionSave: {
    fontSize: 14,
    color: THEME.textMain,
    letterSpacing: 2,
    fontWeight: '500',
  },
});
