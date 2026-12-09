import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  StyleProp,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '../../services/themeService';
import { Fonts } from '../../constants/Typography';

export interface SearchInputProps extends Omit<TextInputProps, 'style'> {
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  onClear?: () => void;
  leftIcon?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  height?: number;
}

/**
 * Control de usuario reutilizable para cajas de búsqueda / campos con icono.
 * Aplica el halo/foco exclusivamente sobre el rectángulo contenedor padre,
 * garantizando que el textbox interior no presente bordes ni halos anidados.
 */
export function SearchInput({
  placeholder = 'Buscar...',
  value,
  onChangeText,
  onClear,
  leftIcon,
  containerStyle,
  inputStyle,
  height = 36,
  onFocus,
  onBlur,
  ...rest
}: SearchInputProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const [isFocused, setIsFocused] = useState(false);

  const handleClear = () => {
    onChangeText('');
    if (onClear) onClear();
  };

  const ringShadow = Platform.OS === 'web' && isFocused
    ? ({ boxShadow: `0 0 0 3px ${tokens.anilloFoco}40` } as any)
    : {};

  return (
    <View
      style={[
        styles.container,
        {
          height,
          backgroundColor: tokens.campoFondo,
          borderColor: isFocused ? tokens.campoBordeFoco : tokens.campoBorde,
          borderWidth: isFocused ? 1.5 : 1,
          ...ringShadow,
        },
        containerStyle,
      ]}
    >
      <View style={styles.iconContainer}>
        {leftIcon || (
          <Search
            size={16}
            color={isFocused ? tokens.primario : tokens.textoSuave}
            strokeWidth={2}
          />
        )}
      </View>

      <TextInput
        style={[
          styles.input,
          {
            color: tokens.texto,
          },
          inputStyle,
        ]}
        placeholder={placeholder}
        placeholderTextColor={tokens.campoPlaceholder}
        value={value}
        onChangeText={onChangeText}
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

      {value.length > 0 && (
        <TouchableOpacity
          onPress={handleClear}
          style={styles.clearBtn}
          accessibilityLabel="Limpiar texto"
        >
          <X size={15} color={tokens.textoSuave} />
        </TouchableOpacity>
      )}
    </View>
  );
}

export default SearchInput;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    paddingHorizontal: 10,
    overflow: 'hidden',
  },
  iconContainer: {
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: Fonts.regular,
    fontSize: 13,
    backgroundColor: 'transparent',
    borderWidth: 0,
    outlineStyle: 'none' as any,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  clearBtn: {
    padding: 4,
    marginLeft: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
