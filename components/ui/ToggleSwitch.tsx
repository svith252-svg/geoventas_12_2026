import React, { useRef, useEffect } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  Animated,
  Platform,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../services/themeService';

export interface ToggleSwitchProps {
  value: boolean;
  onValueChange: (val: boolean) => void;
  disabled?: boolean;
  activeColor?: string;
  activeTrackColor?: string;
  inactiveTrackColor?: string;
  activeThumbColor?: string;
  inactiveThumbColor?: string;
  size?: 'small' | 'medium' | 'large';
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function ToggleSwitch({
  value,
  onValueChange,
  disabled = false,
  activeColor,
  activeTrackColor,
  inactiveTrackColor,
  activeThumbColor,
  inactiveThumbColor,
  size = 'medium',
  style,
  accessibilityLabel = 'Interruptor de encendido y apagado',
}: ToggleSwitchProps) {
  const { tokens } = useTheme();
  const SIZES = {
    small: { trackW: 38, trackH: 22, thumbSize: 16, padding: 3, translate: 16 },
    medium: { trackW: 48, trackH: 26, thumbSize: 20, padding: 3, translate: 22 },
    large: { trackW: 56, trackH: 30, thumbSize: 24, padding: 3, translate: 26 },
  };

  const currentSize = SIZES[size] || SIZES.medium;
  const translateX = useRef(new Animated.Value(value ? currentSize.translate : 0)).current;

  useEffect(() => {
    Animated.timing(translateX, {
      toValue: value ? currentSize.translate : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [value, currentSize.translate, translateX]);

  const handlePress = () => {
    if (!disabled) {
      onValueChange(!value);
    }
  };

  const trackBg = value
    ? activeColor || activeTrackColor || tokens.primario
    : inactiveTrackColor || tokens.borde;
  const thumbBg = value
    ? activeThumbColor || tokens.textoSobrePrimario
    : inactiveThumbColor || tokens.superficie;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.track,
        {
          width: currentSize.trackW,
          height: currentSize.trackH,
          borderRadius: currentSize.trackH / 2,
          backgroundColor: trackBg,
          padding: currentSize.padding,
          opacity: disabled ? 0.55 : 1,
        },
        Platform.OS === 'web' && ({ cursor: disabled ? 'not-allowed' : 'pointer' } as any),
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.thumb,
          {
            width: currentSize.thumbSize,
            height: currentSize.thumbSize,
            borderRadius: currentSize.thumbSize / 2,
            backgroundColor: thumbBg,
            transform: [{ translateX }],
          },
        ]}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  track: {
    justifyContent: 'center',
    position: 'relative',
    ...Platform.select({
      web: {
        transition: 'background-color 0.2s ease',
        userSelect: 'none',
      } as any,
      default: {},
    }),
  },
  thumb: {
    position: 'absolute',
    left: 3,
    ...Platform.select({
      web: {
        boxShadow: '0 2px 5px rgba(0, 0, 0, 0.28), 0 1px 2px rgba(0, 0, 0, 0.15)',
        transition: 'transform 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
      } as any,
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 2.5,
        elevation: 3,
      },
    }),
  },
});

export default ToggleSwitch;
