import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, BackHandler } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clip } from '../types';
import { s, THEME } from '../styles';
import ShareModal from './ShareModal'; // 引入新建的分享组件

export default function DetailScreen({ clip, onBack, showToast }: { clip: Clip; onBack: () => void; showToast: (m: string, t?: 'ok' | 'err') => void }) {
  const insets = useSafeAreaInsets();
  const [shareVisible, setShareVisible] = useState(false); // 控制分享弹窗
  const p = clip.parsed || {};
  const extra = p.extra || {};
  const extraEntries = Object.entries(extra);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // 如果分享弹窗开着，按物理返回键先关弹窗，不退出页面
      if (shareVisible) {
        setShareVisible(false);
        return true;
      }
      onBack();
      return true; // 拦截默认行为
    });
    return () => subscription.remove();
  }, [onBack, shareVisible]);

  return (
    <View style={{ flex: 1, backgroundColor: THEME.bg, paddingBottom: insets.bottom }}>
      {/* 头部：增加右侧分享按钮 */}
      <View style={[s.detailHeader, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
        <TouchableOpacity onPress={onBack} style={s.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={s.backBtnText}>收起</Text>
        </TouchableOpacity>
        
        {/* 分享按钮 */}
        <TouchableOpacity onPress={() => setShareVisible(true)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={[s.backBtnText, { fontWeight: '600' }]}>分享</Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        contentContainerStyle={s.detailBody} 
        showsVerticalScrollIndicator={false}
      >
        <View style={s.detailMeta}>
          <Text style={s.detailType}>{p.type || '未卜'}</Text>
          <Text style={s.detailDate}>{new Date(clip.created_at).toLocaleString('zh-CN').replace(/\//g, '.')}</Text>
        </View>

        <Text style={s.detailTitle}>{p.title || '无题'}</Text>

        {!!p.summary && <Text style={s.detailSummary}>{p.summary}</Text>}

        <View style={s.divider} />

        {/* 还原：关键字渲染 */}
        {!!p.keywords?.length && (
          <View style={s.detailSection}>
            <View style={s.kwContainer}>
              {p.keywords.map((k, i) => (
                <Text key={i} style={s.kwText}>{k}</Text>
              ))}
            </View>
          </View>
        )}

        {/* 还原：附加信息 Extra 渲染 */}
        {extraEntries.length > 0 && (
          <View style={s.detailSection}>
            {extraEntries.map(([k, v]) => (
              <View key={k} style={s.extraRow}>
                <Text style={s.extraKey}>{k}</Text>
                <Text style={s.extraVal}>{Array.isArray(v) ? v.join(' / ') : String(v)}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={s.detailSection}>
          <Text style={s.sectionLabel}>原始记录</Text>
          <Text style={s.rawText} selectable>{clip.raw_text}</Text>
        </View>
      </ScrollView>

      {/* 挂载分享弹窗 */}
      <ShareModal 
        visible={shareVisible} 
        onClose={() => setShareVisible(false)} 
        clip={clip}
      />
    </View>
  );
}
