import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  useWindowDimensions,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react-native';
import { useTheme } from '../../services/themeService';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastProps {
  visible: boolean;
  message: string;
  type?: ToastType;
  duration?: number;
  onDismiss: () => void;
}

export function Toast({
  visible,
  message,
  type = 'success',
  duration = 3200,
  onDismiss,
}: ToastProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { width } = useWindowDimensions();
  const isDesktop = width >= Layout.breakpointTablet;
  const animTranslateY = useRef(new Animated.Value(-60)).current;
  const animOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(animTranslateY, {
          toValue: 0,
          duration: 220,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(animOpacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();

      const timer = setTimeout(() => {
        handleDismiss();
      }, duration);

      return () => clearTimeout(timer);
    } else {
      animTranslateY.setValue(-60);
      animOpacity.setValue(0);
    }
  }, [visible]);

  const handleDismiss = () => {
    Animated.parallel([
      Animated.timing(animTranslateY, {
        toValue: -60,
        duration: 180,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(animOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  if (!visible) return null;

  const iconColor =
    type === 'success'
      ? tokens.exito
      : type === 'error'
      ? tokens.error
      : tokens.info;

  const icon =
    type === 'success' ? (
      <CheckCircle2 size={20} color={iconColor} />
    ) : type === 'error' ? (
      <AlertCircle size={20} color={iconColor} />
    ) : (
      <Info size={20} color={iconColor} />
    );

  const bgColor =
    type === 'success'
      ? tokens.exitoSuave
      : type === 'error'
      ? tokens.errorSuave
      : tokens.infoSuave;

  const borderColor = iconColor;

  return (
    <Animated.View
      style={[
        styles.toastWrapper,
        isDesktop ? styles.toastDesktop : styles.toastMobile,
        {
          opacity: animOpacity,
          transform: [{ translateY: animTranslateY }],
        },
      ]}
    >
      <View
        style={[
          styles.toastContainer,
          {
            backgroundColor: bgColor,
            borderColor,
            ...(Platform.OS === 'web' && tokens.sombraMedia
              ? ({ boxShadow: tokens.sombraMedia } as any)
              : {}),
          },
        ]}
      >
        <View style={styles.iconContainer}>{icon}</View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.titleText, { color: tokens.texto }]}>
            {type === 'success'
              ? '¡Operación exitosa!'
              : type === 'error'
              ? 'Ha ocurrido un error'
              : 'Información'}
          </Text>
          <Text style={[styles.messageText, { color: tokens.textoSuave }]} numberOfLines={2}>
            {message}
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleDismiss}
          style={styles.closeBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <X size={15} color={tokens.textoSuave} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

export default Toast;

const styles = StyleSheet.create({
  toastWrapper: {
    position: 'absolute',
    top: 24,
    zIndex: 99999,
  },
  toastDesktop: {
    right: 28,
    maxWidth: 400,
  },
  toastMobile: {
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  toastContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  iconContainer: {
    marginRight: 12,
  },
  titleText: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    marginBottom: 2,
  },
  messageText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  closeBtn: {
    marginLeft: 12,
  },
});
