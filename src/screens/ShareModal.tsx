import React, { useRef } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, Dimensions, Alert, Platform } from 'react-native';
import ViewShot from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Feather, FontAwesome, Ionicons } from '@expo/vector-icons';
import { Clip } from '../types';
import { Toast, useToast } from '../components/Toast';

const { width } = Dimensions.get('window');

export default function ShareModal({ visible, onClose, clip }: { visible: boolean, onClose: () => void, clip: Clip }) {
  const { toast: localToast, show: showToast } = useToast();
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
        // 请求“仅写入(writeOnly)”权限，避免触发iOS读取相册修改的打断弹窗
        const { status } = await MediaLibrary.requestPermissionsAsync(true);
        if (status !== 'granted') {
          showToast('保存失败，需相册权限', 'err');
          return;
        }

        // 直接用 saveToLibraryAsync 存入相册（Android/iOS通用且不强制新建此App的相册文件夹导致弹窗）
        await MediaLibrary.saveToLibraryAsync(uri);
        
        // 移除自动关闭：onClose(); 
        showToast('图片已保存', 'saved');
      }
    } catch (error) {
      showToast('保存图片失败', 'err');
    }
  };

  // 调起系统分享面板（支持包含图片的安全传递给微信）
  const handleShareImage = async (target: 'friend' | 'moments') => {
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
          onClose(); // 唤起成功后可以把分享菜单顺带关掉
        } else {
          showToast('当前设备不支持分享', 'err');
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
              <View style={styles.iconBox}>
                <Ionicons name="download-outline" size={26} color="#333" />
              </View>
              <Text style={styles.actionText}>保存图片</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={() => handleShareImage('friend')}>
              <View style={[styles.iconBox, { backgroundColor: '#E7F8ED' }]}>
                <Ionicons name="logo-wechat" size={30} color="#07C160" />
              </View>
              <Text style={styles.actionText}>微信好友</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={() => handleShareImage('moments')}>
              <View style={[styles.iconBox, { backgroundColor: '#E7F8ED' }]}>
                <Ionicons name="aperture-outline" size={30} color="#07C160" />
              </View>
              <Text style={styles.actionText}>朋友圈</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>取消</Text>
          </TouchableOpacity>
        </View>

        {/* Local Toast mounted inside Modal for visibility */}
        <Toast msg={localToast.msg} type={localToast.type} toastKey={localToast.key} />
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
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#F3F3F3',
    marginBottom: 10,
    justifyContent: 'center',
    alignItems: 'center',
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
