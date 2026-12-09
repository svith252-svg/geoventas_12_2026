import AppModal from './AppModal';
import React, { useState, useEffect } from 'react';
import {  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { ChevronDown, X, Check, Layers } from 'lucide-react-native';
import { Fonts } from '../../constants/Typography';
import { useTheme } from '../../services/themeService';

export interface OpcionVista {
  id: string;
  label: string;
  n?: number;
  description?: string;
  icon?: React.ReactNode;
}

export interface ModalSelectorVistaProps {
  value: string;
  options: OpcionVista[];
  onChange: (id: string) => void;
  title?: string;
  style?: StyleProp<ViewStyle>;
}

function hexAColorConOpacidad(hex: string, opacidad: number): string {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) {
    return `rgba(15, 27, 45, ${opacidad})`;
  }
  const limpio = hex.replace('#', '');
  if (limpio.length === 3) {
    const r = parseInt(limpio[0] + limpio[0], 16);
    const g = parseInt(limpio[1] + limpio[1], 16);
    const b = parseInt(limpio[2] + limpio[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${opacidad})`;
  }
  if (limpio.length >= 6) {
    const r = parseInt(limpio.slice(0, 2), 16);
    const g = parseInt(limpio.slice(2, 4), 16);
    const b = parseInt(limpio.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacidad})`;
  }
  return `rgba(15, 27, 45, ${opacidad})`;
}

export function ModalSelectorVista({
  value,
  options,
  onChange,
  title = 'Seleccionar vista',
  style,
}: ModalSelectorVistaProps) {
  const tema = useTheme();
  const tokens = tema.tokens;
  const esOscuro = Boolean(tokens.esOscuro);

  const [visible, setVisible] = useState(false);
  const [hoveredOpcion, setHoveredOpcion] = useState<string | null>(null);
  const [botonCerrarHover, setBotonCerrarHover] = useState(false);

  const opcionActiva = options.find((o) => o.id === value) || options[0];

  // Cierre con Escape
  useEffect(() => {
    if (!visible) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const manejarTeclado = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setVisible(false);
      };
      window.addEventListener('keydown', manejarTeclado);
      return () => window.removeEventListener('keydown', manejarTeclado);
    }
  }, [visible]);

  const colorFondoOverlay = hexAColorConOpacidad(
    tokens.texto,
    esOscuro ? 0.65 : 0.50
  );

  return (
    <>
      {/* Botón disparador del selector */}
      <TouchableOpacity
        onPress={() => setVisible(true)}
        activeOpacity={0.8}
        style={[
          styles.disparador,
          {
            backgroundColor: tokens.superficie,
            borderColor: tokens.borde,
          },
          style,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Vista actual: ${opcionActiva ? opcionActiva.label : ''}. Presione para cambiar vista`}
      >
        <View style={[styles.disparadorIconoCaja, { backgroundColor: tokens.primarioSuave }]}>
          <Layers size={15} color={tokens.primario} />
        </View>

        <Text style={[styles.disparadorTexto, { color: tokens.texto }]} numberOfLines={1}>
          {opcionActiva ? opcionActiva.label : 'Seleccionar vista'}
        </Text>

        {opcionActiva && typeof opcionActiva.n === 'number' && (
          <View style={[styles.disparadorBadge, { backgroundColor: tokens.primario }]}>
            <Text style={styles.disparadorBadgeTexto}>{opcionActiva.n}</Text>
          </View>
        )}

        <ChevronDown size={15} color={tokens.textoSuave} style={styles.disparadorChevron} />
      </TouchableOpacity>

      {/* Modal desplegable con cierre táctil inmediato al primer toque fuera */}
      <AppModal legacyContent
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
        statusBarTranslucent
      >
        <View style={[styles.overlay, { backgroundColor: colorFondoOverlay }]}>
          {/* Al primer tacto fuera de su caja se cierra */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setVisible(false)}
            accessibilityLabel="Cerrar opciones de vista"
          />

          <View
            {...({
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': title,
            } as any)}
            style={[
              styles.tarjeta,
              {
                backgroundColor: tokens.superficie,
                borderColor: tokens.borde,
              },
            ]}
          >
            {/* Cabecera del modal */}
            <View style={[styles.cabecera, { borderBottomColor: tokens.borde }]}>
              <View style={styles.cabeceraTituloFila}>
                <Layers size={17} color={tokens.primario} />
                <Text style={[styles.cabeceraTitulo, { color: tokens.texto }]}>
                  {title}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setVisible(false)}
                // @ts-ignore
                onMouseEnter={() => setBotonCerrarHover(true)}
                // @ts-ignore
                onMouseLeave={() => setBotonCerrarHover(false)}
                style={[
                  styles.botonCerrar,
                  botonCerrarHover && { backgroundColor: tokens.superficieSuave },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
              >
                <X size={16} color={botonCerrarHover ? tokens.texto : tokens.textoSuave} />
              </TouchableOpacity>
            </View>

            {/* Lista de opciones */}
            <View style={styles.listaOpciones}>
              {options.map((opcion) => {
                const seleccionada = opcion.id === value;
                const enHover = hoveredOpcion === opcion.id;

                return (
                  <TouchableOpacity
                    key={opcion.id}
                    onPress={() => {
                      onChange(opcion.id);
                      setVisible(false);
                    }}
                    {...({
                      onMouseEnter: () => setHoveredOpcion(opcion.id),
                      onMouseLeave: () => setHoveredOpcion(null),
                    } as any)}
                    activeOpacity={0.8}
                    style={[
                      styles.filaOpcion,
                      {
                        backgroundColor: seleccionada
                          ? tokens.primarioSuave
                          : enHover
                          ? tokens.superficieSuave
                          : 'transparent',
                      },
                    ]}
                  >
                    <View style={styles.opcionIzquierda}>
                      <Text
                        style={[
                          styles.opcionLabel,
                          {
                            color: seleccionada ? tokens.primario : tokens.texto,
                            fontWeight: seleccionada ? '700' : '500',
                          },
                        ]}
                      >
                        {opcion.label}
                      </Text>
                    </View>

                    <View style={styles.opcionDerecha}>
                      {typeof opcion.n === 'number' && (
                        <View
                          style={[
                            styles.badgeCantidad,
                            {
                              backgroundColor: seleccionada
                                ? tokens.primario
                                : tokens.superficieSuave,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeCantidadTexto,
                              { color: seleccionada ? '#FFFFFF' : tokens.textoSuave },
                            ]}
                          >
                            {opcion.n}
                          </Text>
                        </View>
                      )}

                      {seleccionada && (
                        <View style={[styles.circuloCheck, { backgroundColor: tokens.primario }]}>
                          <Check size={12} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </AppModal>
    </>
  );
}

export default ModalSelectorVista;

const styles = StyleSheet.create({
  disparador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    maxWidth: 240,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transition: 'border-color 150ms ease, background-color 150ms ease',
        } as any)
      : {}),
  },
  disparadorIconoCaja: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disparadorTexto: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Fonts.semiBold,
    flexShrink: 1,
  },
  disparadorBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disparadorBadgeTexto: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disparadorChevron: {
    marginLeft: 2,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(3px)',
          WebkitBackdropFilter: 'blur(3px)',
        } as any)
      : {}),
  },
  tarjeta: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
        } as any)
      : {
          elevation: 14,
        }),
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  cabeceraTituloFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cabeceraTitulo: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts.bold,
  },
  botonCerrar: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  listaOpciones: {
    padding: 10,
    gap: 3,
  },
  filaOpcion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transition: 'background-color 150ms ease',
        } as any)
      : {}),
  },
  opcionIzquierda: {
    flex: 1,
    marginRight: 10,
  },
  opcionLabel: {
    fontSize: 14,
    fontFamily: Fonts.medium,
  },
  opcionDerecha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeCantidad: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCantidadTexto: {
    fontSize: 11,
    fontWeight: '700',
  },
  circuloCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
