import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Animated, TouchableOpacity, Text } from 'react-native';
import { s } from '../styles';

export function useToast() {
  const [toast, setToast] = useState<{ msg: string; type: string; key: number; onPress?: () => void }>({ msg: '', type: 'ok', key: 0 });
  const show = useCallback((msg: string, type: 'ok' | 'err' = 'ok', onPress?: () => void) => {
    setToast((t) => ({ msg, type, key: t.key + 1, onPress }));
  }, []);
  return { toast, show };
}

export function Toast({ msg, type, toastKey, onPress }: { msg: string; type: string; toastKey: number; onPress?: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!msg) return;
    opacity.setValue(0);
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(2000),
      Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [toastKey]);

  return (
    <Animated.View style={[s.toast, type === 'err' && s.toastErr, { opacity }]}>
      <TouchableOpacity onPress={onPress ?? undefined} activeOpacity={onPress ? 0.75 : 1} disabled={!onPress}>
        <Text style={s.toastText}>{msg}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}
