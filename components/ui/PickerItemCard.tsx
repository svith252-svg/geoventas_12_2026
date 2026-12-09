import React, { useState } from 'react';
import {
  Pressable,
  View,
  Text,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
  Platform,
} from 'react-native';
import { Check } from 'lucide-react-native';
import { Colors } from '../../constants/Colors';
import { useTheme } from '../../services/themeService';

export interface PickerItemCardProps {
  /** Título principal (ej. "Manzana A") */
  title: string;
  /** Subtítulo descriptivo (ej. "5 lotes en esta manzana") */
  subtitle?: string;
  /** Ícono a la izquierda (ej. <Layers size={22} ... />) */
  icon?: React.ReactNode | ((props: { isSelected: boolean; isHovered: boolean }) => React.ReactNode);
  /** Indica si la tarjeta está seleccionada */
  isSelected?: boolean;
  /** Color temático activo para bordes, badge e iconos (default: #0D9488) */
  activeColor?: string;
  /** Color de fondo al estar seleccionado (default: #F0FDFA) */
  activeBgColor?: string;
  /** Color de fondo al pasar el cursor (Mouse Over) (default: #F8FAFC) */
  hoverBgColor?: string;
  /** Color del borde al pasar el cursor (Mouse Over) (default: activeColor o #14B8A6) */
  hoverBorderColor?: string;
  /** Evento Mouse Over (disparado cuando el puntero del ratón entra en el control) */
  onMouseOver?: (event?: any) => void;
  /** Evento Mouse Enter */
  onMouseEnter?: (event?: any) => void;
  /** Evento Mouse Leave (disparado cuando el puntero sale del control) */
  onMouseLeave?: (event?: any) => void;
  /** Evento Hover In de React Native */
  onHoverIn?: () => void;
  /** Evento Hover Out de React Native */
  onHoverOut?: () => void;
  /** Notificación de cambio de estado Hover (true al entrar el mouse, false al salir) */
  onHoverChange?: (isHovered: boolean) => void;
  /** Evento Click / Tap */
  onPress?: () => void;
  /** Muestra u oculta la pastilla circular con el check al estar seleccionado */
  showCheckmark?: boolean;
  /** Componente personalizado al lado derecho */
  rightComponent?: React.ReactNode;
  /** Deshabilita la interacción */
  disabled?: boolean;
  /** Estilos base adicionales para el contenedor */
  style?: StyleProp<ViewStyle>;
  /** Estilos adicionales aplicados únicamente en estado Mouse Over */
  hoverStyle?: StyleProp<ViewStyle>;
  /** Estilos adicionales aplicados en estado seleccionado */
  selectedStyle?: StyleProp<ViewStyle>;
  /** Estilo personalizado para el título */
  titleStyle?: StyleProp<TextStyle>;
  /** Estilo personalizado para el subtítulo */
  subtitleStyle?: StyleProp<TextStyle>;
  /** Etiqueta de accesibilidad */
  accessibilityLabel?: string;
}

/**
 * Control de usuario: PickerItemCard
 * Tarjeta interactiva con soporte completo para eventos Mouse Over, Hover en Web/Móvil,
 * efectos visuales dinámicos y retroalimentación táctil de alta fidelidad.
 */
export function PickerItemCard({
  title,
  subtitle,
  icon,
  isSelected = false,
  activeColor,
  activeBgColor,
  hoverBgColor,
  hoverBorderColor,
  onMouseOver,
  onMouseEnter,
  onMouseLeave,
  onHoverIn,
  onHoverOut,
  onHoverChange,
  onPress,
  showCheckmark = true,
  rightComponent,
  disabled = false,
  style,
  hoverStyle,
  selectedStyle,
  titleStyle,
  subtitleStyle,
  accessibilityLabel,
}: PickerItemCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const { tokens } = useTheme();
  const selectedColor = activeColor || tokens.primario;
  const selectedBackground = activeBgColor || tokens.primarioSuave;
  const hoveredBackground = hoverBgColor || tokens.superficieSuave;

  const handleMouseEnter = (e?: any) => {
    if (disabled) return;
    setIsHovered(true);
    onHoverChange?.(true);
    onMouseEnter?.(e);
    onMouseOver?.(e);
  };

  const handleMouseLeave = (e?: any) => {
    if (disabled) return;
    setIsHovered(false);
    onHoverChange?.(false);
    onMouseLeave?.(e);
  };

  const handleHoverIn = () => {
    if (disabled) return;
    setIsHovered(true);
    onHoverChange?.(true);
    onHoverIn?.();
    onMouseOver?.();
  };

  const handleHoverOut = () => {
    if (disabled) return;
    setIsHovered(false);
    onHoverChange?.(false);
    onHoverOut?.();
  };

  const effectiveHoverBorder = hoverBorderColor || selectedColor;

  let renderedIcon: React.ReactNode = null;
  if (typeof icon === 'function') {
    renderedIcon = icon({ isSelected, isHovered });
  } else if (icon) {
    renderedIcon = icon;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected, disabled }}
      accessibilityLabel={accessibilityLabel || `${title}${subtitle ? `, ${subtitle}` : ''}`}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      // @ts-ignore - Soporte de eventos de cursor en React Native Web
      onMouseEnter={Platform.OS === 'web' ? handleMouseEnter : undefined}
      // @ts-ignore
      onMouseLeave={Platform.OS === 'web' ? handleMouseLeave : undefined}
      style={({ pressed }: any) => {
        return [
          styles.card,
          { backgroundColor: tokens.superficie, borderColor: tokens.borde },
          Platform.OS === 'web' && ({ cursor: disabled ? 'default' : 'pointer', userSelect: 'none' } as any),
          // Estado Seleccionado base
          isSelected && [
            styles.cardSelected,
            { borderColor: selectedColor, backgroundColor: selectedBackground },
            selectedStyle,
          ],
          // Estado Mouse Over / Hover
          isHovered && !disabled && [
            styles.cardHovered,
            isSelected
              ? { backgroundColor: selectedBackground, borderColor: selectedColor }
              : { backgroundColor: hoveredBackground, borderColor: effectiveHoverBorder },
            hoverStyle,
          ],
          // Estado Pressed
          pressed && !disabled && styles.cardPressed,
          disabled && styles.cardDisabled,
          style,
        ];
      }}
    >
      {/* Ícono a la izquierda */}
      {renderedIcon && (
        <View style={styles.iconContainer}>
          {renderedIcon}
        </View>
      )}

      {/* Título y Subtítulo */}
      <View style={styles.contentContainer}>
        <Text
          style={[
            styles.title,
            { color: tokens.texto },
            isSelected && { color: selectedColor },
            isHovered && !isSelected && { color: tokens.texto },
            titleStyle,
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[
              styles.subtitle,
              { color: tokens.textoSuave },
              isHovered && !isSelected && { color: tokens.textoSuave },
              subtitleStyle,
            ]}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {/* Pastilla de Selección / Check o Componente personalizado */}
      {rightComponent ? (
        rightComponent
      ) : isSelected && showCheckmark ? (
        <View style={[styles.checkPill, { backgroundColor: selectedColor }]}>
          <Check size={14} color={tokens.textoSobrePrimario} />
        </View>
      ) : null}
    </Pressable>
  );
}

export default PickerItemCard;

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardBg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    ...Platform.select({
      web: {
        transition: 'all 0.15s ease-in-out',
      } as any,
      default: {},
    }),
  },
  cardHovered: {
    borderColor: Colors.primary,
    backgroundColor: Colors.bgLight,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(13, 148, 136, 0.12)',
        transform: 'translateY(-1px)',
      } as any,
      default: {
        elevation: 2,
      },
    }),
  },
  cardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  cardDisabled: {
    opacity: 0.5,
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textDark,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  checkPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});
