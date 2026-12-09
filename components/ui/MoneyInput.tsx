import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Platform,
  StyleProp,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import { useTheme } from '../../services/themeService';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';

export interface MoneyInputProps extends Omit<TextInputProps, 'onChangeText' | 'value'> {
  label?: string;
  value?: string | number;
  onChangeValue?: (numericVal: number, formattedStr: string) => void;
  onChangeText?: (text: string) => void;
  error?: string;
  helperText?: string;
  required?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  currencyPrefix?: string;
  compact?: boolean;
}

export function MoneyInput({
  label,
  value,
  onChangeValue,
  onChangeText,
  error,
  helperText,
  required = false,
  containerStyle,
  inputStyle,
  currencyPrefix = 'S/',
  compact = true,
  editable = true,
  placeholder = '0.00',
  onFocus,
  onBlur,
  ...rest
}: MoneyInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const { theme } = useTheme();
  const tokens = theme.tokens;

  // Convertir el valor a string para el input
  const displayValue =
    typeof value === 'number'
      ? value === 0
        ? ''
        : value.toString()
      : (value || '').toString();

  const handleChangeText = (rawText: string) => {
    // Permitir solo números y un punto decimal
    const cleanText = rawText.replace(/[^0-9.]/g, '');
    const parts = cleanText.split('.');
    let formattedText = parts[0];
    if (parts.length > 1) {
      formattedText += '.' + parts.slice(1).join('').slice(0, 2);
    }

    if (onChangeText) {
      onChangeText(formattedText);
    }

    if (onChangeValue) {
      const num = parseFloat(formattedText) || 0;
      onChangeValue(num, formattedText);
    }
  };

  const inputHeight = compact ? Layout.heights.inputCompact : Layout.heights.input;

  const ringShadow = Platform.OS === 'web' && isFocused
    ? ({ boxShadow: `0 0 0 3px ${tokens.anilloFoco}40` } as any)
    : {};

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
            backgroundColor: editable ? tokens.campoFondo : tokens.campoDeshabilitado,
            borderColor: error
              ? tokens.error
              : isFocused
              ? tokens.campoBordeFoco
              : tokens.campoBorde,
            borderWidth: isFocused ? 1.5 : 1,
            ...ringShadow,
          },
          !editable && styles.disabledWrapper,
        ]}
      >
        <View style={styles.prefixContainer}>
          <Text style={[styles.prefixText, { color: tokens.primario }]}>
            {currencyPrefix}
          </Text>
        </View>

        <TextInput
          style={[
            styles.input,
            styles.tabularNums,
            { color: editable ? tokens.texto : tokens.textoDeshabilitado },
            inputStyle,
          ]}
          value={displayValue}
          onChangeText={handleChangeText}
          placeholder={placeholder}
          placeholderTextColor={tokens.campoPlaceholder}
          keyboardType="numeric"
          editable={editable}
          accessibilityLabel={label || 'Monto en Soles'}
          accessibilityRole="text"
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
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: tokens.error }]} numberOfLines={1}>
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[styles.helperText, { color: tokens.textoSuave }]} numberOfLines={1}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

export default MoneyInput;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: 8,
  },
  labelRow: {
    height: 18,
    marginBottom: 4,
    justifyContent: 'center',
  },
  label: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  requiredMark: {
    fontWeight: '700',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Layout.radius.md,
    paddingHorizontal: 0,
    overflow: 'hidden',
  },
  disabledWrapper: {
    opacity: 0.8,
  },
  prefixContainer: {
    paddingLeft: 10,
    paddingRight: 6,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  prefixText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Fonts.semiBold,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: Fonts.regular,
    fontSize: 13.5,
    fontWeight: '500',
    backgroundColor: 'transparent',
    paddingVertical: 0,
    paddingRight: 10,
    paddingLeft: 4,
    outlineStyle: 'none' as any,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    marginTop: 3,
    marginLeft: 2,
  },
  helperText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    marginTop: 3,
    marginLeft: 2,
  },
});
