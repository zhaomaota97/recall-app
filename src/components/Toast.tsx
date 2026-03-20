import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Animated, TouchableOpacity, Text, Image } from 'react-native';
import { s } from '../styles';

// 1. 这是你原本的 Hook，必须保留，不能删哦
export function useToast() {
  const [toast, setToast] = useState<{ msg: string; type: string; key: number; onPress?: () => void }>({ msg: '', type: 'ok', key: 0 });
  const show = useCallback((msg: string, type: 'ok' | 'err' | 'saved' | string = 'ok', onPress?: () => void) => {
    setToast((t) => ({ msg, type, key: t.key + 1, onPress }));
  }, []);
  return { toast, show };
}

// 2. 这是修复了“幽灵拦截”的 Toast 组件

export function Toast({ msg, type, toastKey, onPress }: { msg: string; type: string; toastKey: number; onPress?: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  // 新增状态：控制触摸穿�?
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!msg) {
      // 消息被清空（如点击后手动 dismiss），立即淡出
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
        setIsActive(false);
      });
      return;
    }
    
    setIsActive(true); // 动画开始，允许触摸
    opacity.setValue(0);
    
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(2000),
      Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(({ finished }) => {
      // 动画结束，关闭触摸权限，让手指能穿透它点到下面的按�?
      if (finished) {
        setIsActive(false);
      }
    });
  }, [toastKey, msg]);

  return (
    <Animated.View
      style={[
        s.toast,
        { paddingHorizontal: 0, paddingVertical: 0 }, // �Ƴ���� padding
        type === 'err' && s.toastErr,
        type === 'saved' && {
          backgroundColor: '#ffffff',
          shadowOpacity: 0.15,
          shadowRadius: 12,
          elevation: 5,
          position: 'absolute',
          bottom: '35%',
          transform: [{ translateY: -20 }]
        },
        { opacity }
      ]}
      pointerEvents={isActive ? (onPress ? 'auto' : 'none') : 'none'}
    >
      <TouchableOpacity
        onPress={onPress ?? undefined}
        activeOpacity={onPress ? 0.75 : 1}
        disabled={!onPress}
        style={{
          flexDirection: 'row', 
          alignItems: 'center', 
          justifyContent: 'center',
          paddingHorizontal: 20, 
          paddingVertical: 14,
          width: '100%',
          minWidth: 160,
          borderRadius: 14
        }}
      >
        {type === 'saved' && (
          <Image
            source={require('../../assets/icon.png')}
            style={{ width: 22, height: 22, borderRadius: 6, marginRight: 8, borderWidth: 0.5, borderColor: '#eee' }}
          />
        )}
        <Text style={[
          s.toastText,
          type === 'saved' && { color: '#333', fontWeight: '500' }
        ]}>
          {msg}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}




