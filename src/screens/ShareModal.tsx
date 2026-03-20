import React, { useRef, useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, Dimensions, ScrollView, Platform, LayoutAnimation, UIManager, PanResponder, Animated } from 'react-native';
import ViewShot from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Clip } from '../types';
import { Toast, useToast } from '../components/Toast';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');

export default function ShareModal({ visible, onClose, clip }: { visible: boolean, onClose: () => void, clip: Clip }) {
  const insets = useSafeAreaInsets();
  const { toast: localToast, show: showToast } = useToast();
  const viewShotRef = useRef<ViewShot>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      panY.setValue(0);
      fadeAnim.setValue(0);
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    }
  }, [visible]);

  const handleClose = () => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      onClose();
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => gestureState.dy > 0,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) panY.setValue(gestureState.dy);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 100 || gestureState.vy > 1.5) {
          Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
            onClose();
          });
        } else {
          Animated.spring(panY, {
            toValue: 0,
            bounciness: 10,
            useNativeDriver: false
          }).start();
        }
      }
    })
  ).current;

  const [mode, setMode] = useState<'text-only' | 'full'>('text-only');
  const p = clip.parsed || {};

  const captureImage = async () => {
    if (viewShotRef.current && viewShotRef.current.capture) {
      return await viewShotRef.current.capture();
    }
    return null;
  };

  const handleSaveToAlbum = async () => {
    try {
      const uri = await captureImage();
      if (uri) {
        const { status } = await MediaLibrary.requestPermissionsAsync(true);
        if (status !== 'granted') {
          showToast('保存失败，需相册权限', 'err');
          return;
        }
        await MediaLibrary.saveToLibraryAsync(uri);
        showToast('图片已保存', 'saved');
      }
    } catch (error) {
      showToast('保存图片失败', 'err');
    }
  };

  const handleShareImage = async () => {
    try {
      const uri = await captureImage();
      if (uri) {
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(uri, {
            dialogTitle: '分享精彩收录',
            mimeType: 'image/png',
            UTI: 'public.png'
          });
          handleClose(); 
        } else {
          showToast('当前设备不支持分享', 'err');
        }
      }
    } catch (error) {
      console.log('分享取消或失败', error);
    }
  };

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={handleClose}>
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={handleClose} activeOpacity={1} />

        <ScrollView
          style={styles.previewScroll}
          contentContainerStyle={styles.previewContent}
          showsVerticalScrollIndicator={false}
        >
          <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1 }}>
            <View style={styles.card}>
              {mode === 'full' ? (
                <>
                  <View style={styles.fullMeta}>
                    <Text style={styles.fullType}>{p.type || '未分类'}</Text>
                    <Text style={styles.fullDate}>{new Date(clip.created_at).toLocaleDateString('zh-CN').replace(/\//g, '.')}</Text>
                  </View>
                  
                  <Text style={styles.fullTitle}>{p.title || '无题'}</Text>

                  {!!p.summary && <Text style={styles.fullSummary}>{p.summary}</Text>}

                  {!!p.keywords?.length && (
                    <View style={styles.fullSection}>
                      <View style={styles.fullKwContainer}>
                        {p.keywords.map((k, i) => (
                          <Text key={i} style={styles.fullKwText}>{k}</Text>
                        ))}
                      </View>
                    </View>
                  )}

                  {Object.entries(p.extra || {}).length > 0 && (
                    <View style={styles.fullSection}>
                      {Object.entries(p.extra!).map(([k, v]) => (
                        <View key={k} style={styles.fullExtraRow}>
                          <Text style={styles.fullExtraKey}>{k}</Text>
                          <Text style={styles.fullExtraVal}>{Array.isArray(v) ? v.join(' / ') : String(v)}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <View style={styles.fullDivider} />

                  <View style={styles.fullSection}>
                    <Text style={styles.fullSectionLabel}>原始记录</Text>
                    <Text style={styles.fullRawText}>{clip.raw_text}</Text>
                  </View>

                  <View style={styles.cardFooter}>
                    <View style={styles.brandBox}>
                      <Text style={styles.brandText}>留着 Recall</Text>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.quoteMark}>“</Text>
                  
                  <Text style={styles.rawText}>{clip.raw_text}</Text>
                  
                  <View style={styles.cardDivider} />
                  
                  <View style={styles.cardFooter}>
                    <View style={styles.sourceInfo}>
                      <Text style={styles.titleText}>《{p.title || '无题'}》</Text>
                      <Text style={styles.dateText}>
                        {new Date(clip.created_at).toLocaleDateString('zh-CN').replace(/\//g, '.')}
                      </Text>
                    </View>
                    <View style={styles.brandBox}>
                      <Text style={styles.brandText}>留着 Recall</Text>
                    </View>
                  </View>
                </>
              )}
            </View>
          </ViewShot>
        </ScrollView>

        <Animated.View 
          style={[styles.bottomSheet, { paddingBottom: (insets.bottom || 0) + 20, transform: [{ translateY: panY }] }]}
          {...panResponder.panHandlers}
        >

          <View style={styles.dragHandleContainer}>
            <View style={styles.dragHandle} />
          </View>
          
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setMode(mode === 'text-only' ? 'full' : 'text-only');
              }}
            >
              <View style={styles.iconBox}>
                <Ionicons name={mode === 'text-only' ? "color-palette" : "color-palette-outline"} size={24} color="#666" />
              </View>
              <Text style={styles.actionText}>{mode === 'text-only' ? '默认' : '仅原文'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={handleSaveToAlbum}>
              <View style={styles.iconBox}>
                <Ionicons name="download" size={24} color="#666" />
              </View>
              <Text style={styles.actionText}>保存到相册</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={handleShareImage}>
              <View style={styles.iconBox}>
                <Ionicons name="chatbubble-ellipses" size={24} color="#07C160" />
              </View>
              <Text style={styles.actionText}>分享给朋友</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={handleShareImage}>
              <View style={styles.iconBox}>
                <Ionicons name="aperture" size={24} color="#E2A04A" />
              </View>
              <Text style={styles.actionText}>分享到朋友圈</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        <Toast msg={localToast.msg} type={localToast.type} toastKey={localToast.key} />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  previewScroll: {
    flexShrink: 1,
    marginBottom: 20,
    marginTop: 80,
  },
  previewContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  fullMeta: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  fullType: {
    fontSize: 12,
    color: '#8C4A4A',
    fontWeight: '600',
    letterSpacing: 2,
  },
  fullDate: {
    fontSize: 12,
    color: '#999',
    letterSpacing: 1,
  },
  fullTitle: {
    fontSize: 24,
    color: '#222',
    fontWeight: '400',
    lineHeight: 34,
    letterSpacing: 1,
    marginBottom: 20,
  },
  fullSummary: {
    fontSize: 15,
    color: '#444',
    lineHeight: 26,
    letterSpacing: 0.5,
    marginBottom: 20,
  },
  fullSection: {
    marginBottom: 24,
  },
  fullKwContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  fullKwText: {
    fontSize: 12,
    color: '#666',
    letterSpacing: 1,
    backgroundColor: '#F0EDE5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    overflow: 'hidden',
  },
  fullExtraRow: {
    flexDirection: 'row',
    paddingVertical: 6,
  },
  fullExtraKey: {
    width: '30%',
    fontSize: 12,
    color: '#999',
    letterSpacing: 1,
  },
  fullExtraVal: {
    flex: 1,
    fontSize: 12,
    color: '#444',
    lineHeight: 18,
  },
  fullDivider: {
    height: 1,
    backgroundColor: '#EAE6DB',
    marginBottom: 24,
  },
  fullSectionLabel: {
    fontSize: 11,
    color: '#999',
    letterSpacing: 4,
    marginBottom: 12,
  },
  fullRawText: {
    fontSize: 14,
    color: '#555',
    lineHeight: 26,
    letterSpacing: 0.5,
  },
  card: {
    width: width * 0.85,
    backgroundColor: '#FDFCF8',
    padding: 30,
    borderRadius: 16,
    overflow: 'hidden',
  },
  quoteMark: {
    fontSize: 60,
    color: '#E0DCD0',
    fontFamily: 'Georgia',
    lineHeight: 60,
    marginBottom: -20,
  },
  rawText: {
    fontSize: 17,
    color: '#333333',
    lineHeight: 28,
    letterSpacing: 0.5,
    marginBottom: 30,
    textAlign: 'justify',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#EAE6DB',
    marginBottom: 20,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sourceInfo: {
    flex: 1,
    paddingRight: 10,
  },
  titleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#555',
    marginBottom: 4,
  },
  dateText: {
    fontSize: 12,
    color: '#999',
  },
  brandBox: {
    padding: 6,
    borderWidth: 1,
    borderColor: '#EAE6DB',
    borderRadius: 4,
  },
  brandText: {
    fontSize: 10,
    color: '#999',
  },
  bottomSheet: {
    backgroundColor: '#F7F7F7',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
  },
  dragHandleContainer: {
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 8,
  },
  dragHandle: {
    width: 36,
    height: 4,
    backgroundColor: '#DCDCDC',
    borderRadius: 2,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
    marginTop: 10,
  },
  actionBtn: {
    alignItems: 'center',
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  actionText: {
    fontSize: 12,
    color: '#666',
  },

});
