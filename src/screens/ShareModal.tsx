import React, { useRef } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, Dimensions, Alert, Share as SystemShare, Platform } from 'react-native';
import ViewShot from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';
import { Clip } from '../types';

const { width } = Dimensions.get('window');

export default function ShareModal({ visible, onClose, clip }: { visible: boolean, onClose: () => void, clip: Clip }) {
  const viewShotRef = useRef<ViewShot>(null);
  const p = clip.parsed || {};

  // 捕获图片
  const captureImage = async () => {
    if (viewShotRef.current && viewShotRef.current.capture) {
      return await viewShotRef.current.capture();
    }
    return null;
  };

  // 保存到相册
  const handleSaveToAlbum = async () => {
    try {
      const uri = await captureImage();
      if (uri) {
        const { status } = await MediaLibrary.requestPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('需要权限', '请先允许访问相册权限');
          return;
        }

        const asset = await MediaLibrary.createAssetAsync(uri);
        if (Platform.OS === 'android') {
          // Android 下可选地放进单独相册；若已存在则忽略错误
          try {
            await MediaLibrary.createAlbumAsync('Recall', asset, false);
          } catch {}
        }
        Alert.alert('成功', '已保存到相册');
      }
    } catch (error) {
      Alert.alert('失败', '保存失败，请检查权限');
    }
  };

  // Expo Go 中用系统分享面板，用户可自行选择微信等 App
  const handleShareImage = async (target: 'friend' | 'moments') => {
    try {
      const uri = await captureImage();
      if (uri) {
        await SystemShare.share({
          message: '分享书摘',
          url: uri,
        });

        if (target === 'moments') {
          Alert.alert('提示', '请在微信中选择“分享到朋友圈”');
        }
      }
    } catch (error) {
      console.log('分享取消或失败', error);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        {/* 点击空白处关闭 */}
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} activeOpacity={1} />

        {/* 预览区域：使用 ViewShot 包裹 */}
        <View style={styles.previewContainer}>
          <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1 }}>
            <View style={styles.card}>
              {/* 装饰引号 */}
              <Text style={styles.quoteMark}>“</Text>
              
              {/* 核心原典内容 */}
              <Text style={styles.rawText} numberOfLines={10}>
                {clip.raw_text}
              </Text>
              
              <View style={styles.cardDivider} />
              
              {/* 底部来源与品牌信息 */}
              <View style={styles.cardFooter}>
                <View style={styles.sourceInfo}>
                  <Text style={styles.titleText}>《{p.title || '无题'}》</Text>
                  <Text style={styles.dateText}>
                    {new Date(clip.created_at).toLocaleDateString('zh-CN').replace(/\//g, '.')}
                  </Text>
                </View>
                {/* 这里可以放你的 App Logo 或者二维码 */}
                <View style={styles.brandBox}>
                  <Text style={styles.brandText}>来自留着App</Text>
                </View>
              </View>
            </View>
          </ViewShot>
        </View>

        {/* 底部操作栏 */}
        <View style={styles.bottomSheet}>
          <Text style={styles.sheetTitle}>分享这张卡片</Text>
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionBtn} onPress={handleSaveToAlbum}>
              <View style={styles.iconPlaceholder} />
              <Text style={styles.actionText}>保存图片</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.actionBtn} onPress={() => handleShareImage('friend')}>
              <View style={styles.iconPlaceholder} />
              <Text style={styles.actionText}>微信好友</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.actionBtn} onPress={() => handleShareImage('moments')}>
              <View style={styles.iconPlaceholder} />
              <Text style={styles.actionText}>朋友圈</Text>
            </TouchableOpacity>
          </View>
          
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>取消</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  previewContainer: {
    alignItems: 'center',
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  card: {
    width: width * 0.85,
    backgroundColor: '#FDFCF8', // 带有纸张质感的米白色
    padding: 30,
    borderRadius: 16,
  },
  quoteMark: {
    fontSize: 60,
    color: '#E0DCD0',
    fontFamily: 'Georgia', // 推荐使用衬线体
    lineHeight: 60,
    marginBottom: -20, // 让文字稍微嵌入引号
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
  
  // 底部操作栏样式
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  sheetTitle: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    marginBottom: 20,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 30,
  },
  actionBtn: {
    alignItems: 'center',
  },
  iconPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#F0F0F0', // 实际开发中请替换为微信/相册的 Icon 图片
    marginBottom: 10,
  },
  actionText: {
    fontSize: 12,
    color: '#333',
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 15,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#EEE',
  },
  cancelText: {
    fontSize: 16,
    color: '#333',
  },
});
