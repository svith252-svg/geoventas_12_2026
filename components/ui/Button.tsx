import React, { useState } from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
  StyleProp,
  ViewStyle,
  TextStyle,
  Platform,
} from 'react-native';
import { Save, DoorOpen } from 'lucide-react-native';
import { Colors } from '../../constants/Colors';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';
import { useTheme } from '../../services/themeService';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

const sizeViewStyles: Record<ButtonSize, ViewStyle> = {
  sm: {
    height: 32,
    paddingHorizontal: 12,
  },
  md: {
    height: 38,
    paddingHorizontal: 16,
  },
  lg: {
    height: 44,
    paddingHorizontal: 22,
  },
};

const sizeTextStyles: Record<ButtonSize, TextStyle> = {
  sm: {
    fontSize: 12,
  },
  md: {
    fontSize: 14,
  },
  lg: {
    fontSize: 15,
  },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'left',
  fullWidth = false,
  style,
  textStyle,
  accessibilityLabel,
}: ButtonProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const theme = useTheme();
  const tokens = theme.tokens;

  const isInteractive = !disabled && !loading;

  const lower = (title || '').toLowerCase().trim();
  const isSaveBtn = lower.includes('guardar') || lower.includes('grabar') || lower === 'save';

  // Configuración de colores semánticos por variante
  let bgStyle: ViewStyle = {};
  let hoverBgStyle: ViewStyle = {};
  let pressedBgStyle: ViewStyle = {};
  let textStyleCalculado: TextStyle = {};

  switch (variant) {
    case 'primary':
      bgStyle = {
        backgroundColor: tokens.primario,
        borderColor: tokens.primario,
        borderWidth: 1,
      };
      hoverBgStyle = {
        backgroundColor: tokens.primarioHover,
        borderColor: tokens.primarioHover,
      };
      pressedBgStyle = {
        backgroundColor: tokens.primarioPresionado,
        borderColor: tokens.primarioPresionado,
      };
      textStyleCalculado = {
        color: tokens.textoSobrePrimario,
        fontWeight: '600',
      };
      break;

    case 'secondary':
    case 'outline':
      bgStyle = {
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: tokens.bordeFuerte || tokens.borde,
      };
      hoverBgStyle = {
        backgroundColor: tokens.primarioSuave,
        borderColor: tokens.primarioHover,
      };
      pressedBgStyle = {
        backgroundColor: tokens.primarioSuave,
        borderColor: tokens.primarioPresionado,
      };
      textStyleCalculado = {
        color: tokens.texto,
        fontWeight: '600',
      };
      break;

    case 'ghost':
      bgStyle = {
        backgroundColor: 'transparent',
        borderWidth: 0,
      };
      hoverBgStyle = {
        backgroundColor: tokens.superficieSuave,
      };
      pressedBgStyle = {
        backgroundColor: tokens.superficieSuave,
      };
      textStyleCalculado = {
        color: tokens.primario,
        fontWeight: '600',
      };
      break;

    case 'danger':
      bgStyle = {
        backgroundColor: tokens.error,
        borderColor: tokens.error,
        borderWidth: 1,
      };
      hoverBgStyle = {
        backgroundColor: tokens.error,
        opacity: 0.9,
      };
      pressedBgStyle = {
        backgroundColor: tokens.error,
        opacity: 0.8,
      };
      textStyleCalculado = {
        color: tokens.textoSobreError,
        fontWeight: '600',
      };
      break;
  }

  // Estilo cuando está deshabilitado: fondo deshabilitado sólido y texto legible sin opacidad difusa
  if (!isInteractive) {
    bgStyle = {
      backgroundColor: tokens.fondoDeshabilitado || tokens.campoDeshabilitado || tokens.superficieSuave,
      borderColor: tokens.borde,
      borderWidth: 1,
    };
    textStyleCalculado = {
      color: tokens.textoDeshabilitado,
      fontWeight: '500',
    };
  }

  let renderedIcon = icon;
  if (!renderedIcon && !loading) {
    const iconSize = size === 'sm' ? 14 : size === 'lg' ? 18 : 16;
    if (isSaveBtn) {
      renderedIcon = (
        <Save
          size={iconSize}
          color={isInteractive ? (textStyleCalculado.color as string) : tokens.textoDeshabilitado}
        />
      );
    } else if (lower.includes('cancelar') || lower === 'cancel') {
      renderedIcon = (
        <DoorOpen
          size={iconSize}
          color={isInteractive ? (textStyleCalculado.color as string) : tokens.textoDeshabilitado}
        />
      );
    }
  }

  return (
    <Pressable
      onPress={isInteractive ? onPress : undefined}
      disabled={!isInteractive}
      onHoverIn={Platform.OS === 'web' ? () => setIsHovered(true) : undefined}
      onHoverOut={Platform.OS === 'web' ? () => setIsHovered(false) : undefined}
      onFocus={Platform.OS === 'web' ? () => setIsFocused(true) : undefined}
      onBlur={Platform.OS === 'web' ? () => setIsFocused(false) : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      style={({ pressed }) => [
        styles.base,
        sizeViewStyles[size],
        bgStyle,
        isInteractive && isHovered && hoverBgStyle,
        isInteractive && pressed && pressedBgStyle,
        fullWidth && styles.fullWidth,
        Platform.OS === 'web' &&
          isFocused &&
          ({
            boxShadow: `0 0 0 2px ${tokens.fondo}, 0 0 0 4px ${tokens.anilloFoco}`,
          } as any),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'danger' ? (tokens.textoSobrePrimario || '#FFFFFF') : tokens.primario}
        />
      ) : (
        <View style={styles.contentRow}>
          {renderedIcon && iconPosition === 'left' && <View style={styles.iconLeft}>{renderedIcon}</View>}
          <Text
            style={[
              styles.baseText,
              sizeTextStyles[size],
              textStyleCalculado,
              textStyle,
            ]}
          >
            {title}
          </Text>
          {renderedIcon && iconPosition === 'right' && <View style={styles.iconRight}>{renderedIcon}</View>}
        </View>
      )}
    </Pressable>
  );
}

export default Button;

const styles = StyleSheet.create({
  base: {
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    ...(Platform.OS === 'web'
      ? {
          cursor: 'pointer',
          transition: 'all 150ms ease',
        }
      : {}),
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    width: '100%',
  },
  baseText: {
    fontFamily: Fonts.medium,
    letterSpacing: 0.1,
  },
  iconLeft: {
    marginRight: 6,
  },
  iconRight: {
    marginLeft: 6,
  },
});
