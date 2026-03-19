import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, TouchableOpacity, AppState, Animated, 
  StyleSheet, TextInput, Keyboard, TouchableWithoutFeedback, 
  KeyboardAvoidingView, Platform 
} from 'react-native';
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
  const { lastProcessedText, setLastProcessedText, checkTrigger } = useClipboardStore();

  const [detectedText, setDetectedText] = useState<string | null>(null);
  const detectedTextRef = useRef<string | null>(null);
  const [inputText, setInputText] = useState('');
  
  const slideAnim = useRef(new Animated.Value(300)).current; 
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const isHidingRef = useRef(false);

  useEffect(() => {
    detectedTextRef.current = detectedText;
  }, [detectedText]);

  useEffect(() => {
    return () => {
      // 切换页面视为「暂不」，持久化到磁盘，冷启动后不再重复提示
      if (detectedTextRef.current) {
        useClipboardStore.getState().setLastProcessedText(detectedTextRef.current);
      }
    };
  }, []);

  const showCard = (text: string) => {
    isHidingRef.current = false;
    setDetectedText(text);
    Animated.parallel([
      Animated.spring(slideAnim, { toValue: 0, friction: 9, tension: 35, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 400, useNativeDriver: true })
    ]).start();
  };

  const checkClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      const trimmed = text?.trim();
      const last = useClipboardStore.getState().lastProcessedText;
      console.log('[checkClipboard] trimmed:', trimmed?.slice(0, 20), 'last:', last?.slice(0, 20));
      if (trimmed && trimmed !== last) {
        showCard(trimmed);
      }
    } catch (e) {
      console.log('读取剪贴板失败', e);
    }
  };

  useEffect(() => {
    checkClipboard();
  }, [checkTrigger]);

  useEffect(() => {
    checkClipboard();
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        checkClipboard();
      }
    });
    return () => subscription.remove();
  }, []);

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

  const hideCard = () => {
    isHidingRef.current = true;
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 300, duration: 300, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 0, duration: 250, useNativeDriver: true })
    ]).start(() => { if (isHidingRef.current) setDetectedText(null); });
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
          <View style={localStyles.galleryContainer}>
            
            {/* 顶部：诗集引言区 (强化心智) */}
            <View style={localStyles.quoteHeader}>
              <Text style={localStyles.quoteText}>读过的会忘，</Text>
              <Text style={localStyles.quoteText}>留着的不会。</Text>
            </View>

            {/* 中部：微光提示画布 */}
            <View style={localStyles.canvasWrapper}>
              <TextInput
                style={localStyles.canvasInput}
                multiline
                value={inputText}
                onChangeText={setInputText}
                selectionColor={THEME.textMain}
                autoFocus={false}
                placeholder="轻触记录..." // 极简的引导词
                placeholderTextColor={THEME.textMain + '20'} // 极度微弱的透明度 (约12%)
              />
            </View>

            {/* 底部：极简操作区 */}
            <View style={localStyles.controlsArea}>
              <TouchableOpacity onPress={handleManualExtract} activeOpacity={0.6} style={localStyles.linkBtn}>
                <Text style={localStyles.extractHintLink}>从剪贴板提取</Text>
              </TouchableOpacity>

              <TouchableOpacity style={localStyles.extractBtn} onPress={handleManualSubmit} activeOpacity={0.7}>
                <Text style={localStyles.extractBtnText}>存一条</Text>
              </TouchableOpacity>
            </View>

          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      {/* 嗅探面板：美术馆展签 (保持原样) */}
      {detectedText && (
        <Animated.View 
          style={[
            localStyles.sniffPanel, 
            { transform: [{ translateY: slideAnim }], opacity: opacityAnim }
          ]}
        >
          <View style={localStyles.placardHeader}>
            <View style={localStyles.placardDot} />
            <Text style={localStyles.cardTitle}>发现新痕迹</Text>
          </View>
          
          <Text style={localStyles.cardText} numberOfLines={4}>{detectedText}</Text>
          
          <View style={localStyles.cardActions}>
            <TouchableOpacity 
              onPress={handleIgnore} 
              style={localStyles.actionBtn}
              hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
            >
              <Text style={localStyles.actionIgnore}>暂不</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              onPress={() => executeSave(detectedText, true)} 
              style={localStyles.actionBtnPrimary}
              activeOpacity={0.8}
            >
              <Text style={localStyles.actionSave}>收录</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const localStyles = StyleSheet.create({
  galleryContainer: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 32,
    justifyContent: 'space-between',
  },
  
  // --- 顶部：诗集引言区 ---
  quoteHeader: {
    marginTop: 10,
    marginBottom: 40,
  },
  quoteText: {
    fontSize: 24,
    color: THEME.textMain,
    fontWeight: '200',
    letterSpacing: 4,
    lineHeight: 40,
    opacity: 0.9,
  },

  // --- 中部：微光提示画布 ---
  canvasWrapper: {
    flex: 1,
    // 增加一条极淡的底线，框定输入区域，暗示“这里是画布”
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: THEME.textMain + '15', 
    marginBottom: 24, // 与底部操作区拉开距离
  },
  canvasInput: {
    flex: 1,
    fontSize: 18,
    color: THEME.textMain,
    lineHeight: 36,
    fontWeight: '300',
    textAlignVertical: 'top',
    letterSpacing: 1,
  },

  // --- 底部：极简操作区 ---
  controlsArea: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16, // 稍微收紧，因为上面有了底线
    marginBottom: Platform.OS === 'ios' ? 10 : 24,
  },
  linkBtn: {
    paddingVertical: 8,
  },
  extractHintLink: {
    fontSize: 13,
    color: THEME.textLight,
    letterSpacing: 2,
    textDecorationLine: 'underline',
    textDecorationColor: THEME.textLight + '50',
  },
  extractBtn: {
    paddingVertical: 12,
    paddingHorizontal: 32,
    backgroundColor: THEME.textMain,
    borderRadius: 0,
  },
  extractBtnText: {
    fontSize: 14,
    color: THEME.bg,
    letterSpacing: 4,
    fontWeight: '500',
  },
  
  // --- 嗅探面板：美术馆展签 (Placard) ---
  sniffPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: THEME.bg,
    paddingTop: 40,
    paddingHorizontal: 32,
    paddingBottom: Platform.OS === 'ios' ? 56 : 40,
    zIndex: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 24,
  },
  placardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  placardDot: {
    width: 4,
    height: 4,
    backgroundColor: THEME.textMain,
    borderRadius: 2,
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 11,
    color: THEME.textLight,
    letterSpacing: 4,
    fontWeight: '600',
  },
  cardText: {
    fontSize: 16,
    color: THEME.textMain,
    lineHeight: 32,
    marginBottom: 40,
    fontWeight: '300',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontStyle: 'italic',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 24,
  },
  actionBtn: {
    paddingVertical: 12,
  },
  actionBtnPrimary: {
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderWidth: 1,
    borderColor: THEME.textMain,
    borderRadius: 0,
  },
  actionIgnore: {
    fontSize: 14,
    color: THEME.textLight,
    letterSpacing: 2,
  },
  actionSave: {
    fontSize: 14,
    color: THEME.textMain,
    letterSpacing: 4,
    fontWeight: '500',
  },
});
