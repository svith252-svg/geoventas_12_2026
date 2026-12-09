import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { useTheme } from '../../services/themeService';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';

export type BadgeVariant =
  | 'libre'
  | 'disponible'
  | 'vendido'
  | 'reservado'
  | 'construccion'
  | 'entregado'
  | 'efectivo'
  | 'transferencia'
  | 'yape'
  | 'plin'
  | 'tarjeta'
  | 'deposito'
  | 'success'
  | 'warning'
  | 'danger'
  | 'error'
  | 'info'
  | 'neutral'
  | 'cad';

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant | string;
  dot?: boolean;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Badge({
  label,
  variant = 'neutral',
  dot = false,
  icon,
  size = 'md',
  style,
  textStyle,
}: BadgeProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;

  const getColors = () => {
    const v = (variant || '').toLowerCase();

    // Métodos de pago
    if (v.includes('efectivo')) {
      return {
        bg: tokens.exitoSuave,
        text: tokens.exito,
        border: tokens.borde,
        dot: tokens.exito,
      };
    }
    if (v.includes('transf') || v.includes('banc') || v.includes('depós') || v.includes('deposito')) {
      return {
        bg: tokens.infoSuave,
        text: tokens.info,
        border: tokens.borde,
        dot: tokens.info,
      };
    }
    if (v.includes('yape') || v.includes('plin')) {
      return {
        bg: tokens.primarioSuave,
        text: tokens.primario,
        border: tokens.borde,
        dot: tokens.primario,
      };
    }
    if (v.includes('tarjeta')) {
      return {
        bg: tokens.advertenciaSuave,
        text: tokens.advertencia,
        border: tokens.borde,
        dot: tokens.advertencia,
      };
    }

    // Estados de Lotes y Semántica
    switch (v) {
      case 'disponible':
      case 'libre':
      case 'success':
      case 'pagado':
        return {
          bg: tokens.exitoSuave,
          text: tokens.exito,
          border: 'transparent',
          dot: tokens.exito,
        };
      case 'vendido':
      case 'danger':
      case 'error':
      case 'anulado':
        return {
          bg: tokens.errorSuave,
          text: tokens.error,
          border: 'transparent',
          dot: tokens.error,
        };
      case 'reservado':
      case 'warning':
      case 'pendiente':
        return {
          bg: tokens.advertenciaSuave,
          text: tokens.advertencia,
          border: 'transparent',
          dot: tokens.advertencia,
        };
      case 'construccion':
      case 'info':
      case 'en proceso':
        return {
          bg: tokens.infoSuave,
          text: tokens.info,
          border: 'transparent',
          dot: tokens.info,
        };
      case 'entregado':
        return {
          bg: tokens.superficieSuave,
          text: tokens.texto,
          border: tokens.borde,
          dot: tokens.texto,
        };
      case 'cad':
        return {
          bg: tokens.superficieElevada,
          text: tokens.acento,
          border: tokens.borde,
          dot: tokens.acento,
        };
      case 'neutral':
      default:
        return {
          bg: tokens.superficieSuave,
          text: tokens.textoSuave,
          border: tokens.borde,
          dot: tokens.textoSuave,
        };
    }
  };

  const colors = getColors();

  return (
    <View
      style={[
        styles.badge,
        size === 'sm' ? styles.badgeSm : styles.badgeMd,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: colors.border !== 'transparent' ? 1 : 0,
        },
        style,
      ]}
    >
      {dot && (
        <View style={[styles.dot, { backgroundColor: colors.dot }]} />
      )}
      {icon && <View style={styles.iconWrapper}>{icon}</View>}
      <Text
        style={[
          styles.text,
          size === 'sm' ? styles.textSm : styles.textMd,
          { color: colors.text },
          textStyle,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

export const Chip = Badge;
export default Badge;

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Layout.radius.pill,
    alignSelf: 'flex-start',
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  badgeMd: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: Layout.radius.pill,
    marginRight: 6,
  },
  iconWrapper: {
    marginRight: 4,
  },
  text: {
    fontFamily: Fonts.medium,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  textSm: {
    fontSize: 10.5,
    lineHeight: 14,
  },
  textMd: {
    fontSize: 11.5,
    lineHeight: 15,
  },
});
