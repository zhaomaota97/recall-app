import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Animated, TouchableOpacity, Text } from 'react-native';
import { s } from '../styles';

// 1. 这是你原本的 Hook，必须保留，不能删哦
export function useToast() {
  const [toast, setToast] = useState<{ msg: string; type: string; key: number; onPress?: () => void }>({ msg: '', type: 'ok', key: 0 });
  const show = useCallback((msg: string, type: 'ok' | 'err' = 'ok', onPress?: () => void) => {
    setToast((t) => ({ msg, type, key: t.key + 1, onPress }));
  }, []);
  return { toast, show };
}

// 2. 这是修复了“幽灵拦截”的 Toast 组件
export function Toast({ msg, type, toastKey, onPress }: { msg: string; type: string; toastKey: number; onPress?: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  // 新增状态：控制触摸穿透
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!msg) return;
    
    setIsActive(true); // 动画开始，允许触摸
    opacity.setValue(0);
    
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(2000),
      Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(({ finished }) => {
      // 动画结束，关闭触摸权限，让手指能穿透它点到下面的按钮
      if (finished) {
        setIsActive(false);
      }
    });
  }, [toastKey, msg]);

  return (
    <Animated.View 
      style={[s.toast, type === 'err' && s.toastErr, { opacity }]}
      // 核心修复：isActive 为 false 时，变成“空气”
      pointerEvents={isActive ? "auto" : "none"}
    >
      <TouchableOpacity 
        onPress={onPress ?? undefined} 
        activeOpacity={onPress ? 0.75 : 1} 
        disabled={!onPress}
      >
        <Text style={s.toastText}>{msg}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}
