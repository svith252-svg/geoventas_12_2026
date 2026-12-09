import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { Check, MapPin, Minus, Square, X } from 'lucide-react-native';
import { Fonts } from '../constants/Typography';
import {
  ThemeType,
  TEMAS_DISPONIBLES,
  getTemaActual,
  aplicarTema,
  onCambioTema,
} from '../services/themeService';

export interface TemaScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}

type PaletaPrevia = {
  accent: string;
  header: string;
  background: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  selected: string;
  line: string;
  exito: string;
  exitoSuave: string;
  textoSobrePrimario: string;
};

function obtenerPaleta(id: string): PaletaPrevia {
  const tema = TEMAS_DISPONIBLES[id as ThemeType] || TEMAS_DISPONIBLES.ecologico;
  const t = tema.tokens;
  return {
    accent: t.primario,
    header: t.barraFondo,
    background: t.fondo,
    surface: t.superficie,
    border: t.borde,
    text: t.texto,
    muted: t.textoSuave,
    selected: t.primarioSuave,
    line: t.bordeFuerte,
    exito: t.exito,
    exitoSuave: t.exitoSuave,
    textoSobrePrimario: t.textoSobrePrimario || '#FFFFFF',
  };
}

function MiniaturaTema({
  paleta,
  pequeno,
}: {
  paleta: PaletaPrevia;
  pequeno: boolean;
}) {
  return (
    <View
      accessible={false}
      pointerEvents="none"
      style={[
        styles.miniatura,
        pequeno && styles.miniaturaPequena,
        {
          backgroundColor: paleta.background,
          borderColor: paleta.border,
        },
      ]}
    >
      {/* Barra superior con 3 líneas tipo menú */}
      <View
        style={[
          styles.miniaturaBarra,
          { backgroundColor: paleta.header },
        ]}
      >
        <View style={styles.miniaturaHamburguesa}>
          <View style={styles.miniaturaHamburguesaLinea} />
          <View style={styles.miniaturaHamburguesaLinea} />
          <View style={styles.miniaturaHamburguesaLinea} />
        </View>
      </View>

      {/* Cuerpo con barra lateral y tarjetas */}
      <View style={styles.miniaturaCuerpo}>
        <View
          style={[
            styles.miniaturaBarraLateral,
            { backgroundColor: paleta.header },
          ]}
        >
          {[0, 1, 2, 3, 4].map((item) => (
            <View key={item} style={styles.miniaturaNavLinea} />
          ))}
        </View>

        <View style={styles.miniaturaContenido}>
          {[0, 1].map((item) => (
            <View
              key={item}
              style={[
                styles.miniaturaTarjeta,
                {
                  backgroundColor: paleta.surface,
                  borderColor: paleta.border,
                },
              ]}
            >
              <View
                style={[
                  styles.miniaturaPunto,
                  { backgroundColor: paleta.accent },
                ]}
              />
              <View style={styles.miniaturaTexto}>
                <View
                  style={[
                    styles.miniaturaTextoLinea,
                    { backgroundColor: paleta.line },
                  ]}
                />
                <View
                  style={[
                    styles.miniaturaTextoLinea,
                    styles.miniaturaLineaCorta,
                    { backgroundColor: paleta.border },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export default function TemaScreen({ onBack, onNavigate }: TemaScreenProps) {
  const [temaActivo, setTemaActivo] = useState<ThemeType>(
    () => getTemaActual(),
  );
  const [anchoDisponible, setAnchoDisponible] = useState(0);
  const [mensajeToast, setMensajeToast] = useState<string | null>(null);
  const temporizadorToast = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const desuscribir = onCambioTema((nuevoTema) => {
      setTemaActivo(nuevoTema);
    });

    return () => {
      desuscribir();

      if (temporizadorToast.current) {
        clearTimeout(temporizadorToast.current);
      }
    };
  }, []);

  const handleSeleccionarTema = (temaId: ThemeType) => {
    if (temaId === temaActivo) return;

    const ok = aplicarTema(temaId);
    if (!ok) return;

    setTemaActivo(temaId);

    if (temporizadorToast.current) {
      clearTimeout(temporizadorToast.current);
    }

    const nombre = TEMAS_DISPONIBLES[temaId]?.name || temaId;
    setMensajeToast(`${nombre} aplicado`);

    temporizadorToast.current = setTimeout(() => {
      setMensajeToast(null);
      temporizadorToast.current = null;
    }, 2600);
  };

  const ordenTemas = ['azul', 'ecologico', 'reposteria', 'tienda_online', 'oscuro'];
  const temasLista = Object.values(TEMAS_DISPONIBLES).sort((a, b) => {
    const aIndex = ordenTemas.indexOf(a.id);
    const bIndex = ordenTemas.indexOf(b.id);

    return (aIndex < 0 ? 99 : aIndex) - (bIndex < 0 ? 99 : bIndex);
  });

  const apilado = anchoDisponible < 920;
  const esMovil = anchoDisponible < 520;
  const paleta = obtenerPaleta(temaActivo);
  const tokensActivos =
    TEMAS_DISPONIBLES[temaActivo]?.tokens || TEMAS_DISPONIBLES.ecologico.tokens;
  const esOscuro = Boolean(TEMAS_DISPONIBLES[temaActivo]?.tokens && temaActivo === 'oscuro');

  const ui = {
    fondo: tokensActivos.fondo,
    superficie: esOscuro ? tokensActivos.superficie : '#FFFFFF',
    superficieSuave: tokensActivos.superficieSuave,
    borde: tokensActivos.borde,
    texto: tokensActivos.texto,
    textoSuave: tokensActivos.textoSuave,
    primario: tokensActivos.primario,
    primarioSuave: tokensActivos.primarioSuave,
    acento: tokensActivos.acento,
    barraFondo: tokensActivos.barraFondo,
    barraTexto: tokensActivos.barraTexto,
  };

  return (
    <View
      style={[styles.pantalla, { backgroundColor: ui.fondo }]}
      onLayout={(evento) => {
        setAnchoDisponible(evento.nativeEvent.layout.width);
      }}
    >
      <ScrollView
        style={styles.desplazamiento}
        contentContainerStyle={[
          styles.contenido,
          esMovil && styles.contenidoMovil,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.panelPrincipal,
            apilado && styles.panelPrincipalApilado,
            {
              backgroundColor: ui.superficie,
              borderColor: ui.borde,
            },
          ]}
        >
          {/* Columna Izquierda: Lista de Temas */}
          <View
            style={[
              styles.columnaTemas,
              apilado
                ? styles.columnaTemasApilada
                : styles.columnaTemasEscritorio,
              { borderColor: ui.borde },
            ]}
          >
            <View style={styles.encabezadoTemas}>
              <Text style={[styles.tituloSeccion, { color: ui.texto }]}>
                Temas
              </Text>
            </View>

            <View style={styles.listaTemas}>
              {temasLista.map((tema) => {
                const seleccionado = tema.id === temaActivo;
                const miniaturaPaleta = obtenerPaleta(tema.id);

                return (
                  <TouchableOpacity
                    key={tema.id}
                    accessibilityRole="radio"
                    accessibilityLabel={tema.name}
                    accessibilityState={{ checked: seleccionado }}
                    onPress={() => handleSeleccionarTema(tema.id)}
                    activeOpacity={0.85}
                    style={[
                      styles.opcionTema,
                      esMovil && styles.opcionTemaMovil,
                      {
                        backgroundColor: seleccionado
                          ? (esOscuro ? 'rgba(37, 99, 235, 0.14)' : ui.primarioSuave)
                          : (esOscuro ? '#181C23' : ui.superficieSuave),
                        borderColor: seleccionado
                          ? ui.primario
                          : (esOscuro ? ui.borde : 'transparent'),
                        borderWidth: seleccionado ? 1.5 : 1,
                      },
                    ]}
                  >
                    {/* Botón Radio */}
                    <View
                      style={[
                        styles.radio,
                        {
                          borderColor: seleccionado
                            ? ui.primario
                            : ui.textoSuave,
                        },
                      ]}
                    >
                      {seleccionado && (
                        <View
                          style={[
                            styles.radioPunto,
                            { backgroundColor: ui.primario },
                          ]}
                        />
                      )}
                    </View>

                    {/* Miniatura visual del tema */}
                    <MiniaturaTema
                      paleta={miniaturaPaleta}
                      pequeno={esMovil}
                    />

                    {/* Nombre del tema */}
                    <Text
                      style={[
                        styles.nombreTema,
                        { color: ui.texto },
                      ]}
                    >
                      {tema.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Columna Derecha: Vista Previa */}
          <View
            style={[
              styles.columnaVistaPrevia,
              apilado && styles.columnaVistaPreviaApilada,
            ]}
          >
            <View style={styles.encabezadoVistaPrevia}>
              <Text style={[styles.tituloSeccion, { color: ui.texto }]}>
                Vista previa
              </Text>

              {/* Insignia: En uso */}
              <View
                accessibilityLabel={`${TEMAS_DISPONIBLES[temaActivo]?.name || 'Tema'}, en uso`}
                style={[
                  styles.insigniaUso,
                  {
                    borderColor: ui.primario,
                    backgroundColor: ui.primarioSuave,
                  },
                ]}
              >
                <View
                  style={[
                    styles.insigniaPunto,
                    { backgroundColor: ui.primario },
                  ]}
                />
                <Text
                  style={[
                    styles.insigniaTexto,
                    { color: ui.primario },
                  ]}
                >
                  En uso
                </Text>
              </View>
            </View>

            {/* Escenario de previsualización */}
            <View
              style={[
                styles.escenarioPrevia,
                esMovil && styles.escenarioPreviaMovil,
                {
                  backgroundColor: esOscuro ? '#0F1115' : ui.superficieSuave,
                  borderColor: ui.borde,
                  borderWidth: 1,
                },
              ]}
            >
              {/* Ventana de demostración GeoVentas */}
              <View
                style={[
                  styles.ventanaPrevia,
                  {
                    backgroundColor: paleta.background,
                    borderColor: paleta.border,
                  },
                ]}
              >
                {/* Cabecera de la ventana */}
                <View
                  style={[
                    styles.ventanaCabecera,
                    { backgroundColor: paleta.header },
                  ]}
                >
                  <Text style={styles.ventanaMarca}>
                    GeoVentas
                  </Text>

                  <View
                    accessible={false}
                    pointerEvents="none"
                    style={styles.ventanaControles}
                  >
                    <Minus size={13} color="#FFFFFF" />
                    <Square size={10} color="#FFFFFF" />
                    <X size={13} color="#FFFFFF" />
                  </View>
                </View>

                {/* Cuerpo de la ventana */}
                <View
                  style={[
                    styles.ventanaCuerpo,
                    esMovil && styles.ventanaCuerpoMovil,
                  ]}
                >
                  <View
                    style={[
                      styles.tarjetaMuestra,
                      esMovil && styles.tarjetaMuestraMovil,
                      {
                        backgroundColor: paleta.surface,
                        borderColor: paleta.border,
                      },
                    ]}
                  >
                    {/* Encabezado de la tarjeta */}
                    <View style={styles.muestraEncabezado}>
                      <View style={styles.muestraEncabezadoTexto}>
                        <Text
                          style={[
                            styles.muestraTitulo,
                            { color: paleta.text },
                          ]}
                        >
                          Liquidación de comisión
                        </Text>
                        <Text
                          style={[
                            styles.muestraSubtitulo,
                            { color: paleta.muted },
                          ]}
                        >
                          Asesor inmobiliario
                        </Text>
                      </View>

                      {/* Insignia Pagado */}
                      <View
                        style={[
                          styles.insigniaPagado,
                          {
                            backgroundColor: paleta.exitoSuave,
                            borderColor: paleta.exito,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.insigniaPagadoTexto,
                            { color: paleta.exito },
                          ]}
                        >
                          Pagado
                        </Text>
                      </View>
                    </View>

                    {/* Métricas con divisores */}
                    <View
                      style={[
                        styles.metricasContenedor,
                        esMovil && styles.metricasContenedorMovil,
                        { borderColor: paleta.border },
                      ]}
                    >
                      <View style={styles.metricaItem}>
                        <Text
                          style={[
                            styles.metricaEtiqueta,
                            { color: paleta.muted },
                          ]}
                        >
                          Monto del lote
                        </Text>
                        <Text
                          style={[
                            styles.metricaValor,
                            { color: paleta.text },
                          ]}
                        >
                          S/ 45.600,00
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.metricaItem,
                          esMovil
                            ? styles.metricaItemDerechaMovil
                            : styles.metricaItemDerecha,
                          { borderColor: paleta.border },
                        ]}
                      >
                        <Text
                          style={[
                            styles.metricaEtiqueta,
                            { color: paleta.muted },
                          ]}
                        >
                          Comisión 10%
                        </Text>
                        <Text
                          style={[
                            styles.metricaValor,
                            { color: paleta.text },
                          ]}
                        >
                          S/ 4.560,00
                        </Text>
                      </View>
                    </View>

                    {/* Fila de Ubicación */}
                    <View style={styles.filaUbicacion}>
                      <MapPin size={13} color={paleta.accent} />
                      <Text
                        style={[
                          styles.textoUbicacion,
                          { color: paleta.muted },
                        ]}
                      >
                        Brisas de Pachacámac Country · Mz. A - Lote 01
                      </Text>
                    </View>

                    {/* Botones de acción */}
                    <View
                      pointerEvents="none"
                      style={styles.accionesMuestra}
                    >
                      <View
                        style={[
                          styles.botonPrincipal,
                          { backgroundColor: paleta.accent },
                        ]}
                      >
                        <Text
                          style={[
                            styles.botonPrincipalTexto,
                            { color: paleta.textoSobrePrimario },
                          ]}
                        >
                          Guardar comisión
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.botonSecundario,
                          { borderColor: paleta.border, backgroundColor: 'transparent' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.botonSecundarioTexto,
                            { color: paleta.text },
                          ]}
                        >
                          Cancelar
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Notificación Toast accesible */}
      {mensajeToast && (
        <View
          accessibilityLiveRegion="polite"
          pointerEvents="none"
          style={[
            styles.notificacionToast,
            { backgroundColor: ui.barraFondo },
          ]}
        >
          <Check size={14} color="#FFFFFF" />
          <Text style={[styles.notificacionTexto, { color: ui.barraTexto }]}>
            {mensajeToast}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    minWidth: 0,
  },
  desplazamiento: {
    flex: 1,
  },
  contenido: {
    width: '100%',
    alignSelf: 'center',
  },
  contenidoMovil: {
    width: '100%',
  },
  panelPrincipal: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)' }
      : { elevation: 2 }),
  },
  panelPrincipalApilado: {
    flexDirection: 'column',
    padding: 16,
    borderRadius: 16,
  },
  columnaTemas: {
    minWidth: 0,
  },
  columnaTemasEscritorio: {
    width: '100%',
    maxWidth: 320,
    paddingRight: 22,
    borderRightWidth: 1,
  },
  columnaTemasApilada: {
    width: '100%',
    paddingBottom: 18,
    borderBottomWidth: 1,
  },
  encabezadoTemas: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  tituloSeccion: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    fontWeight: '700',
  },
  listaTemas: {
    gap: 12,
  },
  opcionTema: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 82,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
  },
  opcionTemaMovil: {
    minHeight: 74,
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioPunto: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  nombreTema: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  miniatura: {
    width: 114,
    height: 60,
    flexShrink: 0,
    borderWidth: 1,
    borderRadius: 6,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)' }
      : { elevation: 1 }),
  },
  miniaturaPequena: {
    width: 96,
    height: 52,
  },
  miniaturaBarra: {
    height: 11,
    paddingHorizontal: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniaturaHamburguesa: {
    gap: 1.5,
  },
  miniaturaHamburguesaLinea: {
    width: 7,
    height: 1,
    backgroundColor: '#FFFFFF',
    opacity: 0.85,
    borderRadius: 0.5,
  },
  miniaturaCuerpo: {
    flex: 1,
    flexDirection: 'row',
  },
  miniaturaBarraLateral: {
    width: 19,
    paddingHorizontal: 4,
    paddingTop: 5,
    gap: 3.5,
  },
  miniaturaNavLinea: {
    height: 1.5,
    borderRadius: 0.8,
    backgroundColor: '#FFFFFF',
    opacity: 0.35,
  },
  miniaturaContenido: {
    flex: 1,
    padding: 4,
    gap: 3,
    justifyContent: 'center',
  },
  miniaturaTarjeta: {
    flex: 1,
    minHeight: 16,
    maxHeight: 19,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    paddingHorizontal: 4,
    borderRadius: 3,
    borderWidth: 0.5,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)' }
      : {}),
  },
  miniaturaPunto: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    flexShrink: 0,
  },
  miniaturaTexto: {
    flex: 1,
    gap: 2,
  },
  miniaturaTextoLinea: {
    height: 1.5,
    width: '80%',
    borderRadius: 0.8,
  },
  miniaturaLineaCorta: {
    width: '52%',
  },
  columnaVistaPrevia: {
    flex: 1,
    minWidth: 0,
    paddingLeft: 24,
  },
  columnaVistaPreviaApilada: {
    flex: 0,
    paddingLeft: 0,
    paddingTop: 18,
  },
  encabezadoVistaPrevia: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  insigniaUso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 14,
  },
  insigniaPunto: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  insigniaTexto: {
    fontSize: 11,
    fontWeight: '600',
  },
  escenarioPrevia: {
    padding: 24,
    borderRadius: 16,
  },
  escenarioPreviaMovil: {
    padding: 12,
  },
  ventanaPrevia: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.10)' }
      : { elevation: 3 }),
  },
  ventanaCabecera: {
    height: 38,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ventanaMarca: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  ventanaControles: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ventanaCuerpo: {
    padding: 18,
  },
  ventanaCuerpoMovil: {
    padding: 10,
  },
  tarjetaMuestra: {
    padding: 20,
    borderWidth: 1,
    borderRadius: 10,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 1px 4px rgba(0, 0, 0, 0.04)' }
      : {}),
  },
  tarjetaMuestraMovil: {
    padding: 14,
  },
  muestraEncabezado: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  muestraEncabezadoTexto: {
    flex: 1,
    minWidth: 0,
  },
  muestraTitulo: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  muestraSubtitulo: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  insigniaPagado: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: 6,
  },
  insigniaPagadoTexto: {
    fontSize: 11,
    fontWeight: '600',
  },
  metricasContenedor: {
    flexDirection: 'row',
    marginTop: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  metricasContenedorMovil: {
    flexDirection: 'column',
    gap: 12,
  },
  metricaItem: {
    flex: 1,
    minWidth: 0,
  },
  metricaItemDerecha: {
    borderLeftWidth: 1,
    paddingLeft: 20,
    marginLeft: 16,
  },
  metricaItemDerechaMovil: {
    borderTopWidth: 1,
    paddingTop: 12,
  },
  metricaEtiqueta: {
    fontSize: 11,
    lineHeight: 15,
  },
  metricaValor: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  filaUbicacion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  textoUbicacion: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    lineHeight: 16,
  },
  accionesMuestra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  botonPrincipal: {
    minHeight: 34,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  botonPrincipalTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  botonSecundario: {
    minHeight: 34,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonSecundarioTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  notificacionToast: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    maxWidth: '90%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    zIndex: 100,
    elevation: 4,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 12px rgba(0, 0, 0, 0.20)' }
      : {}),
  },
  notificacionTexto: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '600',
  },
});