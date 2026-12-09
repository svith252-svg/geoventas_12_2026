import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  StyleSheet,
  Platform,
  StyleProp,
  ViewStyle,
  TextStyle,
  useWindowDimensions,
} from 'react-native';
import { Fonts } from '../../constants/Typography';
import { useTheme } from '../../services/themeService';

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  prefixIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  required?: boolean;
}

export function Input({
  label,
  error,
  helperText,
  leftIcon,
  prefixIcon,
  rightIcon,
  containerStyle,
  inputStyle,
  required,
  onFocus,
  onBlur,
  editable = true,
  ...rest
}: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const { width } = useWindowDimensions();
  const isMobile = width < 640;
  const theme = useTheme();
  const tokens = theme.tokens;

  const effectiveLeftIcon = leftIcon || prefixIcon;

  // Tokens del tema activo
  const fieldHeight = isMobile ? 44 : 36;
  const focusRing = `${tokens.anilloFoco}40`; // 25% opacidad para el anillo

  const wrapperBorder = error
    ? tokens.error
    : isFocused
    ? tokens.campoBordeFoco
    : isHovered && editable
    ? tokens.bordeFuerte
    : tokens.campoBorde;

  const wrapperBg = !editable ? tokens.campoDeshabilitado : tokens.campoFondo;

  // Si la etiqueta contiene "(opcional)", separamos el texto para darle peso 400
  const isOptional = label?.toLowerCase().includes('(opcional)');
  const cleanLabel = isOptional ? label.replace(/\(opcional\)/i, '').trim() : label;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: tokens.texto }]}>
            {cleanLabel}
            {isOptional && (
              <Text style={[styles.optionalText, { color: tokens.textoSuave }]}>
                {' '}(opcional)
              </Text>
            )}
          </Text>
          {required && (
            <Text style={[styles.requiredMark, { color: tokens.error }]}> *</Text>
          )}
        </View>
      )}

      <View
        style={[
          styles.inputWrapper,
          {
            height: fieldHeight,
            backgroundColor: wrapperBg,
            borderColor: wrapperBorder,
          },
          !editable && styles.disabledWrapper,
          Platform.OS === 'web' &&
            isFocused &&
            ({
              boxShadow: `0 0 0 3px ${focusRing}`,
            } as any),
        ]}
        {...(Platform.OS === 'web'
          ? ({
              onMouseEnter: () => setIsHovered(true),
              onMouseLeave: () => setIsHovered(false),
            } as any)
          : {})}
      >
        {effectiveLeftIcon && (
          <View style={styles.iconLeft}>{effectiveLeftIcon}</View>
        )}

        <TextInput
          style={[
            styles.input,
            {
              color: !editable ? tokens.textoDeshabilitado : tokens.texto,
              backgroundColor: 'transparent',
              paddingLeft: effectiveLeftIcon ? 36 : 12,
            },
            inputStyle,
          ]}
          placeholderTextColor={tokens.campoPlaceholder}
          editable={editable}
          onFocus={(e) => {
            setIsFocused(true);
            if (onFocus) onFocus(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            if (onBlur) onBlur(e);
          }}
          {...rest}
        />

        {rightIcon && <View style={styles.iconRight}>{rightIcon}</View>}
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: tokens.error }]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.helperText, { color: tokens.textoSuave }]}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

export default Input;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: 0,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
    fontFamily: Fonts.medium,
  },
  optionalText: {
    fontSize: 12,
    fontWeight: '400',
    fontFamily: Fonts.regular,
  },
  requiredMark: {
    fontSize: 12,
    fontWeight: '500',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    ...(Platform.OS === 'web'
      ? {
          transition: 'border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease',
        }
      : {}),
  },
  disabledWrapper: {
    cursor: 'not-allowed' as any,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingRight: 12,
    fontSize: 13,
    fontWeight: '400',
    fontFamily: Fonts.regular,
  },
  iconLeft: {
    position: 'absolute',
    left: 10,
    zIndex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconRight: {
    paddingRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 11.5,
    marginTop: 4,
    fontWeight: '500',
    fontFamily: Fonts.regular,
  },
  helperText: {
    fontSize: 11.5,
    marginTop: 4,
    fontFamily: Fonts.regular,
  },
});
