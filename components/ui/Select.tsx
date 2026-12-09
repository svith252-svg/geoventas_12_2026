import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  StyleProp,
  ViewStyle,
  TextStyle,
  useWindowDimensions,
} from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import { Fonts } from '../../constants/Typography';
import { useTheme } from '../../services/themeService';
import { ModalSeleccionConBuscador } from './ModalSeleccionConBuscador';

export interface SelectOption {
  label: string;
  value: string;
  subtitle?: string;
  [key: string]: any;
}

export interface SelectProps {
  label?: string;
  value?: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  compact?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  triggerStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Select({
  label,
  value,
  options,
  onChange,
  placeholder = 'Seleccionar...',
  error,
  helperText,
  required = false,
  disabled = false,
  searchable = true,
  compact = true,
  containerStyle,
  triggerStyle,
  textStyle,
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const { width } = useWindowDimensions();
  const isMobile = width < 640;
  const theme = useTheme();
  const tokens = theme.tokens;

  const selectedOption = options.find((opt) => opt.value === value);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  const fieldHeight = isMobile ? 44 : 36;
  const focusRing = `${tokens.anilloFoco}40`;

  const wrapperBorder = error
    ? tokens.error
    : isOpen
    ? tokens.campoBordeFoco
    : isHovered && !disabled
    ? tokens.bordeFuerte
    : tokens.campoBorde;

  const wrapperBg = disabled ? tokens.campoDeshabilitado : tokens.campoFondo;

  const isOptional = label?.toLowerCase().includes('(opcional)');
  const cleanLabel = isOptional ? label?.replace(/\(opcional\)/i, '').trim() : label;

  // Derivación semántica del título del modal
  let tituloModal = cleanLabel || placeholder;
  if (!cleanLabel && options.length > 0) {
    const primeraOpcion = options[0].label.toLowerCase();
    if (primeraOpcion.includes('proyecto')) {
      tituloModal = 'Seleccionar proyecto';
    } else if (primeraOpcion.includes('asesor')) {
      tituloModal = 'Seleccionar asesor';
    } else if (primeraOpcion.includes('manzana')) {
      tituloModal = 'Seleccionar manzana';
    } else if (primeraOpcion.includes('lote')) {
      tituloModal = 'Seleccionar lote';
    } else if (primeraOpcion.includes('cliente')) {
      tituloModal = 'Seleccionar cliente';
    }
  }

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: tokens.texto }]} numberOfLines={1}>
            {cleanLabel}
            {isOptional && (
              <Text style={[styles.optionalText, { color: tokens.textoSuave }]}>
                {' '}(opcional)
              </Text>
            )}
            {required && <Text style={[styles.requiredMark, { color: tokens.error }]}> *</Text>}
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={[
          styles.triggerWrapper,
          {
            height: fieldHeight,
            backgroundColor: wrapperBg,
            borderColor: wrapperBorder,
          },
          disabled && styles.disabledWrapper,
          Platform.OS === 'web' &&
            isOpen &&
            ({
              boxShadow: `0 0 0 3px ${focusRing}`,
            } as any),
          triggerStyle,
        ]}
        onPress={() => !disabled && setIsOpen(true)}
        disabled={disabled}
        activeOpacity={0.7}
        // @ts-ignore
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        accessibilityRole="combobox"
        aria-expanded={isOpen}
      >
        <Text
          style={[
            styles.valueText,
            { color: selectedOption ? (disabled ? tokens.textoDeshabilitado : tokens.texto) : tokens.campoPlaceholder },
            textStyle,
          ]}
          numberOfLines={1}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>

        <View style={styles.chevronIcon}>
          <ChevronDown
            size={16}
            color={disabled ? tokens.textoDeshabilitado : isHovered ? tokens.primario : tokens.textoSuave}
          />
        </View>
      </TouchableOpacity>

      {error ? (
        <Text style={[styles.errorText, { color: tokens.error }]} numberOfLines={1}>
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[styles.helperText, { color: tokens.textoSuave }]} numberOfLines={1}>
          {helperText}
        </Text>
      ) : null}

      {/* MODAL REUTILIZABLE CON BUSCADOR Y DISEÑO UNIFICADO */}
      <ModalSeleccionConBuscador
        visible={isOpen}
        onClose={() => setIsOpen(false)}
        title={tituloModal || 'Seleccionar opción'}
        options={options}
        value={value}
        onSelect={(val) => {
          handleSelect(val);
        }}
      />
    </View>
  );
}

export const Combobox = Select;
export default Select;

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
  triggerWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          transition: 'border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease',
          cursor: 'pointer',
        }
      : {}),
  },
  disabledWrapper: {
    cursor: 'not-allowed' as any,
  },
  valueText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '400',
    fontFamily: Fonts.regular,
  },
  chevronIcon: {
    marginLeft: 6,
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
