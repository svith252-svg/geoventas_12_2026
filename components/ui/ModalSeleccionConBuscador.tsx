import AppModal from './AppModal';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  TextInput,
  Animated,
  useWindowDimensions,
  } from 'react-native';
import { Search, X, Check } from 'lucide-react-native';
import { Fonts } from '../../constants/Typography';
import { useTheme } from '../../services/themeService';

export interface OpcionModalSeleccion {
  label: string;
  value: string;
  subtitle?: string;
  [key: string]: any;
}

export interface ModalSeleccionConBuscadorProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: OpcionModalSeleccion[];
  value?: string | null;
  onSelect: (value: string, option?: OpcionModalSeleccion) => void;
  placeholderBusqueda?: string;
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

/**
 * Resalta las coincidencias de texto con fondo amarillo suave (#FFE08A) y esquinas de 3px
 */
function TextoConCoincidenciaResaltada({
  texto,
  busqueda,
  estiloBase,
}: {
  texto: string;
  busqueda: string;
  estiloBase: any;
}) {
  const termino = busqueda.trim();
  if (!termino) {
    return <Text style={estiloBase}>{texto}</Text>;
  }

  const textoMin = texto.toLowerCase();
  const terminoMin = termino.toLowerCase();
  const indice = textoMin.indexOf(terminoMin);

  if (indice === -1) {
    return <Text style={estiloBase}>{texto}</Text>;
  }

  const partes: React.ReactNode[] = [];
  let cursor = 0;
  let keyIndex = 0;

  while (cursor < texto.length) {
    const matchIndex = texto.toLowerCase().indexOf(terminoMin, cursor);
    if (matchIndex === -1) {
      partes.push(
        <Text key={`t-${keyIndex++}`} style={estiloBase}>
          {texto.slice(cursor)}
        </Text>
      );
      break;
    }

    if (matchIndex > cursor) {
      partes.push(
        <Text key={`t-${keyIndex++}`} style={estiloBase}>
          {texto.slice(cursor, matchIndex)}
        </Text>
      );
    }

    const fragmentoCoincidente = texto.slice(matchIndex, matchIndex + termino.length);
    partes.push(
      <Text
        key={`h-${keyIndex++}`}
        style={[
          estiloBase,
          {
            backgroundColor: '#FFE08A',
            color: '#1A1A1A',
            borderRadius: 3,
            overflow: 'hidden',
          },
        ]}
      >
        {fragmentoCoincidente}
      </Text>
    );

    cursor = matchIndex + termino.length;
  }

  return <Text style={estiloBase}>{partes}</Text>;
}

export function ModalSeleccionConBuscador({
  visible,
  onClose,
  title,
  options,
  value,
  onSelect,
  placeholderBusqueda = 'Buscar…',
}: ModalSeleccionConBuscadorProps) {
  const tema = useTheme();
  const tokens = tema.tokens;
  const esOscuro = Boolean(tokens.esOscuro);
  const { height: ventanaAlto } = useWindowDimensions();

  const [terminoBusqueda, setTerminoBusqueda] = useState('');
  const [enFocoBuscador, setEnFocoBuscador] = useState(false);
  const [valorHover, setValorHover] = useState<string | null>(null);
  const [botonCerrarHover, setBotonCerrarHover] = useState(false);

  const inputRef = useRef<any>(null);
  const animacionOpacidad = useRef(new Animated.Value(0)).current;
  const animacionDesplazamiento = useRef(new Animated.Value(8)).current;

  // Animación de entrada de 160ms al abrir: aparece subiendo 8px con fade
  useEffect(() => {
    if (visible) {
      setTerminoBusqueda('');
      animacionOpacidad.setValue(0);
      animacionDesplazamiento.setValue(8);

      Animated.parallel([
        Animated.timing(animacionOpacidad, {
          toValue: 1,
          duration: 160,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(animacionDesplazamiento, {
          toValue: 0,
          duration: 160,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();

      const temporizador = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);

      return () => clearTimeout(temporizador);
    } else {
      setTerminoBusqueda('');
      setEnFocoBuscador(false);
      setValorHover(null);
      setBotonCerrarHover(false);
    }
  }, [visible, animacionOpacidad, animacionDesplazamiento]);

  // Cierre accesible con tecla Escape en plataforma Web
  useEffect(() => {
    if (!visible) return;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const manejarTeclado = (evento: KeyboardEvent) => {
        if (evento.key === 'Escape') {
          onClose();
        }
      };
      window.addEventListener('keydown', manejarTeclado);
      return () => {
        window.removeEventListener('keydown', manejarTeclado);
      };
    }
  }, [visible, onClose]);

  // Detecta si una opción representa la categoría general "Todos los..."
  const esOpcionTodos = (opt: OpcionModalSeleccion) => {
    const l = opt.label.trim().toLowerCase();
    return l.startsWith('todo') || opt.value === 'todos' || opt.value === '';
  };

  // Filtrado en tiempo real sin distinguir mayúsculas ni minúsculas
  const opcionesFiltradas = useMemo(() => {
    const q = terminoBusqueda.trim().toLowerCase();
    if (!q) return options;

    return options.filter((opt) => {
      const etiquetaCoincide = opt.label.toLowerCase().includes(q);
      const subtituloCoincide = opt.subtitle
        ? opt.subtitle.toLowerCase().includes(q)
        : false;
      return etiquetaCoincide || subtituloCoincide;
    });
  }, [options, terminoBusqueda]);

  // Cantidad total sin contar "Todos..."
  const cantidadDisponibles = useMemo(() => {
    return options.filter((opt) => !esOpcionTodos(opt)).length;
  }, [options]);

  const handleElegirOpcion = (opcion: OpcionModalSeleccion) => {
    onSelect(opcion.value, opcion);
    onClose();
  };

  if (!visible) return null;

  // Mantiene visible el screen detrás del modal y aplica desenfoque en web.
  const colorFondoOverlay = hexAColorConOpacidad(
    tokens.texto,
    esOscuro ? 0.30 : 0.18
  );

  return (
    <AppModal legacyContent
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={[
          styles.overlay,
          { backgroundColor: colorFondoOverlay },
          Platform.OS === 'web' && ({
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
          } as any),
        ]}
      >
        {/* Fondo táctil para cerrar al pulsar afuera */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Cerrar modal"
        />

        {/* Tarjeta del modal */}
        <Animated.View
          {...({
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': title,
          } as any)}
          style={[
            styles.tarjeta,
            {
              backgroundColor: tokens.superficie,
              maxHeight: Math.min(ventanaAlto * 0.8, 620),
              opacity: animacionOpacidad,
              transform: [{ translateY: animacionDesplazamiento }],
            },
          ]}
        >
          {/* Cabecera */}
          <View style={styles.cabecera}>
            <Text
              style={[
                styles.tituloCabecera,
                { color: tokens.texto },
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>

            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.7}
              // @ts-ignore
              onMouseEnter={() => setBotonCerrarHover(true)}
              // @ts-ignore
              onMouseLeave={() => setBotonCerrarHover(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              style={[
                styles.botonCerrar,
                botonCerrarHover && {
                  backgroundColor: tokens.superficieSuave,
                },
              ]}
            >
              <X
                size={18}
                color={botonCerrarHover ? tokens.texto : tokens.textoSuave}
              />
            </TouchableOpacity>
          </View>

          {/* Campo de búsqueda */}
          <View style={styles.seccionBuscador}>
            <View
              style={[
                styles.contenedorBuscador,
                {
                  backgroundColor: enFocoBuscador
                    ? esOscuro
                      ? tokens.superficieElevada
                      : '#FFFFFF'
                    : tokens.superficieSuave,
                  borderColor: enFocoBuscador
                    ? tokens.primario
                    : 'transparent',
                },
                Platform.OS === 'web' &&
                  enFocoBuscador &&
                  ({
                    boxShadow: `0 0 0 3px ${tokens.primarioSuave}`,
                  } as any),
              ]}
            >
              <Search
                size={18}
                color={enFocoBuscador ? tokens.primario : tokens.textoSuave}
              />
              <TextInput
                ref={inputRef}
                value={terminoBusqueda}
                onChangeText={setTerminoBusqueda}
                placeholder={placeholderBusqueda}
                placeholderTextColor={tokens.campoPlaceholder || tokens.textoSuave}
                onFocus={() => setEnFocoBuscador(true)}
                onBlur={() => setEnFocoBuscador(false)}
                style={[
                  styles.inputBuscador,
                  { color: tokens.texto },
                ]}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
              />
              {terminoBusqueda.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setTerminoBusqueda('');
                    inputRef.current?.focus();
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.botonLimpiarBusqueda}
                  accessibilityLabel="Borrar búsqueda"
                >
                  <X size={15} color={tokens.textoSuave} />
                </TouchableOpacity>
              )}
            </View>

            {/* Contador de opciones */}
            <View style={styles.filaContador}>
              <Text
                style={[
                  styles.textoContador,
                  { color: tokens.textoSuave },
                ]}
              >
                {terminoBusqueda.trim().length === 0
                  ? `${cantidadDisponibles} DISPONIBLES`
                  : `${opcionesFiltradas.length} ${
                      opcionesFiltradas.length === 1 ? 'RESULTADO' : 'RESULTADOS'
                    }`}
              </Text>
            </View>
          </View>

          {/* Línea divisoria suave debajo del buscador */}
          <View
            style={[
              styles.lineaDivisoriaSuave,
              { backgroundColor: tokens.borde },
            ]}
          />

          {/* Lista de opciones con scroll interno */}
          <ScrollView
            style={styles.listaScroll}
            contentContainerStyle={styles.listaContenido}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            {opcionesFiltradas.length === 0 ? (
              <View style={styles.cajaSinResultados}>
                <Text
                  style={[
                    styles.textoSinResultados,
                    { color: tokens.textoSuave },
                  ]}
                >
                  Sin resultados para &ldquo;{terminoBusqueda}&rdquo;
                </Text>
              </View>
            ) : (
              opcionesFiltradas.map((opcion) => {
                const estaSeleccionada = opcion.value === value;
                const estaEnHover = valorHover === opcion.value;

                return (
                  <Pressable
                    key={opcion.value}
                    accessibilityRole="button"
                    // @ts-ignore
                    aria-selected={estaSeleccionada}
                    onPress={() => handleElegirOpcion(opcion)}
                    onHoverIn={() => setValorHover(opcion.value)}
                    onHoverOut={() => setValorHover(null)}
                    style={[
                      styles.filaOpcion,
                      {
                        backgroundColor: estaSeleccionada
                          ? tokens.primarioSuave
                          : estaEnHover
                          ? tokens.superficieSuave
                          : 'transparent',
                      },
                    ]}
                  >
                    <View style={styles.textoOpcionColumna}>
                      <TextoConCoincidenciaResaltada
                        texto={opcion.label}
                        busqueda={terminoBusqueda}
                        estiloBase={[
                          styles.textoOpcion,
                          {
                            color: estaSeleccionada
                              ? tokens.primario
                              : tokens.texto,
                            fontWeight: estaSeleccionada ? '700' : '500',
                          },
                        ]}
                      />
                      {opcion.subtitle ? (
                        <Text
                          style={[
                            styles.subtituloOpcion,
                            { color: tokens.textoSuave },
                          ]}
                          numberOfLines={1}
                        >
                          {opcion.subtitle}
                        </Text>
                      ) : null}
                    </View>

                    {/* Círculo de 22px con icono Check blanco únicamente en la fila seleccionada */}
                    {estaSeleccionada ? (
                      <View
                        style={[
                          styles.circuloCheck,
                          { backgroundColor: tokens.primario },
                        ]}
                      >
                        <Check size={13} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </Animated.View>
      </View>
    </AppModal>
  );
}

export default ModalSeleccionConBuscador;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  tarjeta: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 16,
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
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  tituloCabecera: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Fonts.bold,
    flex: 1,
    marginRight: 10,
  },
  botonCerrar: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transition: 'background-color 150ms ease, color 150ms ease',
        } as any)
      : {}),
  },
  seccionBuscador: {
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  contenedorBuscador: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    ...(Platform.OS === 'web'
      ? ({
          transition: 'background-color 150ms ease, border-color 150ms ease, box-shadow 150ms ease',
        } as any)
      : {}),
  },
  inputBuscador: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    fontFamily: Fonts.regular,
    paddingVertical: 0,
    backgroundColor: 'transparent',
    ...(Platform.OS === 'web'
      ? ({
        } as any)
      : {}),
  },
  botonLimpiarBusqueda: {
    padding: 4,
    borderRadius: 4,
  },
  filaContador: {
    marginTop: 8,
    paddingHorizontal: 2,
  },
  textoContador: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Fonts.semiBold,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  lineaDivisoriaSuave: {
    height: 1,
    width: '100%',
    opacity: 0.8,
  },
  listaScroll: {
    flexGrow: 0,
    maxHeight: 380,
  },
  listaContenido: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filaOpcion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 2,
    borderWidth: 0,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transition: 'background-color 150ms ease, color 150ms ease',
        } as any)
      : {}),
  },
  textoOpcionColumna: {
    flex: 1,
    marginRight: 10,
  },
  textoOpcion: {
    fontSize: 15,
    fontFamily: Fonts.medium,
    lineHeight: 20,
  },
  subtituloOpcion: {
    fontSize: 12,
    fontFamily: Fonts.regular,
    marginTop: 2,
    lineHeight: 16,
  },
  circuloCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cajaSinResultados: {
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoSinResultados: {
    fontSize: 14,
    fontFamily: Fonts.regular,
    textAlign: 'center',
  },
});
