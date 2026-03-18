import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clip } from '../types';
import { s, THEME } from '../styles';

export default function DetailScreen({ clip, onBack }: { clip: Clip; onBack: () => void }) {
  const p = clip.parsed || {};
  const extra = p.extra || {};
  const extraEntries = Object.entries(extra);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.bg }} edges={['top']}>
      <View style={s.detailHeader}>
        <TouchableOpacity onPress={onBack} style={s.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={s.backBtnText}>收起</Text>
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={s.detailBody} showsVerticalScrollIndicator={false}>
        <View style={s.detailMeta}>
          <Text style={s.detailType}>{p.type || '未卜'}</Text>
          <Text style={s.detailDate}>{new Date(clip.created_at).toLocaleString('zh-CN').replace(/\//g, '.')}</Text>
        </View>

        <Text style={s.detailTitle}>{p.title || '无题'}</Text>

        {!!p.summary && <Text style={s.detailSummary}>{p.summary}</Text>}

        <View style={s.divider} />

        {!!p.keywords?.length && (
          <View style={s.detailSection}>
            <View style={s.kwContainer}>
              {p.keywords.map((k, i) => (
                <Text key={i} style={s.kwText}>{k}</Text>
              ))}
            </View>
          </View>
        )}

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
          <Text style={s.sectionLabel}>原 典</Text>
          <Text style={s.rawText} selectable>{clip.raw_text}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
