import React, { useState } from 'react';
import { Pressable, StyleSheet, ViewStyle, StyleProp, useWindowDimensions } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { useTheme } from '../../services/themeService';

export interface BotonVolverProps {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Componente reutilizable BotonVolver
 * Adaptable automáticamente a todos los temas visuales de GeoVentas.
 */
export function BotonVolver({ onPress, style }: BotonVolverProps) {
  const { width } = useWindowDimensions();
  const [hovered, setHovered] = useState<boolean>(false);
  const theme = useTheme();
  const tokens = theme.tokens;

  const colorFondo = hovered
    ? tokens.controlCabeceraHover || tokens.superficieSuave
    : (tokens.controlCabeceraFondo !== 'transparent' ? tokens.controlCabeceraFondo : tokens.superficie);
  const colorBorde = hovered
    ? tokens.bordeFuerte || tokens.primario
    : (tokens.controlCabeceraBorde || tokens.borde);
  const colorIcono = tokens.controlCabeceraIcono || tokens.primario;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Volver"
      // @ts-ignore
      title="Volver"
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      hitSlop={width < 720 ? 6 : undefined}
      style={({ pressed }) => [
        estilos.boton,
        {
          backgroundColor: colorFondo,
          borderColor: colorBorde,
        },
        pressed && estilos.botonPresionado,
        style,
      ]}
    >
      <ArrowLeft size={19} color={colorIcono} strokeWidth={2.4} />
    </Pressable>
  );
}

export default BotonVolver;

const estilos = StyleSheet.create({
  boton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonPresionado: {
    transform: [{ scale: 0.96 }],
  },
});
