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
} from 'react-native';
import { Fonts } from '../../constants/Typography';
import { Layout } from '../../constants/Layout';
import { useTheme } from '../../services/themeService';

export interface ThemedTextInputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  prefix?: React.ReactNode | string;
  suffix?: React.ReactNode | string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  wrapperStyle?: StyleProp<ViewStyle>;
  required?: boolean;
  compact?: boolean;
}

/**
 * Control de Usuario: ThemedTextInput
 * Totalmente integrado con el sistema de tokens semánticos de GeoVentas
 */
export const ThemedTextInput: React.FC<ThemedTextInputProps> = ({
  label,
  error,
  helperText,
  prefix,
  suffix,
  containerStyle,
  inputStyle,
  wrapperStyle,
  required,
  compact = true,
  editable = true,
  onFocus,
  onBlur,
  style,
  ...rest
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const theme = useTheme();
  const tokens = theme.tokens;

  const inputHeight = compact ? Layout.heights.inputCompact : Layout.heights.input;
  const focusRing = `${tokens.anilloFoco}40`; // 25% opacidad para el anillo

  const wrapperBorder = error
    ? tokens.error
    : isFocused
    ? tokens.campoBordeFoco
    : isHovered && editable
    ? tokens.bordeFuerte
    : tokens.campoBorde;

  const wrapperBg = !editable ? tokens.campoDeshabilitado : tokens.campoFondo;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: tokens.texto }]} numberOfLines={1}>
            {label}
            {required && <Text style={[styles.requiredMark, { color: tokens.error }]}> *</Text>}
          </Text>
        </View>
      )}

      <View
        style={[
          styles.inputWrapper,
          {
            height: inputHeight,
            backgroundColor: wrapperBg,
            borderColor: wrapperBorder,
          },
          !editable && styles.disabledWrapper,
          Platform.OS === 'web' &&
            isFocused &&
            ({
              boxShadow: `0 0 0 3px ${focusRing}`,
            } as any),
          wrapperStyle,
          style,
        ]}
        {...(Platform.OS === 'web'
          ? ({
              onMouseEnter: () => setIsHovered(true),
              onMouseLeave: () => setIsHovered(false),
            } as any)
          : {})}
      >
        {prefix && (
          <View style={styles.prefixBox}>
            {typeof prefix === 'string' ? (
              <Text style={[styles.prefixText, { color: isFocused ? tokens.primario : tokens.textoSuave }]}>
                {prefix}
              </Text>
            ) : (
              prefix
            )}
          </View>
        )}

        <TextInput
          style={[
            styles.input,
            styles.tabularNums,
            {
              color: !editable ? tokens.textoDeshabilitado : tokens.texto,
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

        {suffix && (
          <View style={styles.suffixBox}>
            {typeof suffix === 'string' ? (
              <View
                style={[
                  styles.suffixBadge,
                  {
                    backgroundColor: tokens.superficieSuave,
                    borderColor: isFocused ? tokens.primario : tokens.borde,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.suffixBadgeText,
                    { color: isFocused ? tokens.primario : tokens.textoSuave },
                  ]}
                >
                  {suffix}
                </Text>
              </View>
            ) : (
              suffix
            )}
          </View>
        )}
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: tokens.error }]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.helperText, { color: tokens.textoSuave }]}>{helperText}</Text>
      ) : null}
    </View>
  );
};

export default ThemedTextInput;

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  labelRow: {
    marginBottom: 4,
  },
  label: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  requiredMark: {
    fontFamily: Fonts.medium,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          transition: 'border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease',
        }
      : {}),
  },
  disabledWrapper: {
    cursor: 'not-allowed' as any,
  },
  prefixBox: {
    paddingLeft: 10,
    paddingRight: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  prefixText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 10,
    fontSize: 13,
    fontFamily: Fonts.regular,
    backgroundColor: 'transparent',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  suffixBox: {
    paddingRight: 6,
    paddingLeft: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suffixBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  suffixBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
  },
  errorText: {
    fontSize: 11,
    marginTop: 3,
    fontFamily: Fonts.regular,
  },
  helperText: {
    fontSize: 11,
    marginTop: 3,
    fontFamily: Fonts.regular,
  },
});
