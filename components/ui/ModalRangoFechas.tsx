import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Modal,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  X,
  RotateCcw,
  Check,
} from 'lucide-react-native';
import { Fonts } from '../../constants/Typography';
import { useTheme } from '../../services/themeService';

export interface ModalRangoFechasProps {
  visible: boolean;
  onClose: () => void;
  fechaDesde: string; // Formato 'dd/mm/yyyy' o ''
  fechaHasta: string; // Formato 'dd/mm/yyyy' o ''
  onAplicar: (desde: string, hasta: string) => void;
  title?: string;
}

const NOMBRES_MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'];

function parsearFechaCadena(cadena: string): Date | null {
  if (!cadena || cadena.trim().length < 8) return null;
  const partes = cadena.trim().split('/');
  if (partes.length !== 3) return null;
  const dia = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10) - 1;
  const anio = parseInt(partes[2], 10);
  if (isNaN(dia) || isNaN(mes) || isNaN(anio)) return null;
  const f = new Date(anio, mes, dia);
  return isNaN(f.getTime()) ? null : f;
}

function formatearFechaCadena(f: Date | null): string {
  if (!f) return '';
  const d = String(f.getDate()).padStart(2, '0');
  const m = String(f.getMonth() + 1).padStart(2, '0');
  const a = f.getFullYear();
  return `${d}/${m}/${a}`;
}

function sonMismoDia(f1: Date | null, f2: Date | null): boolean {
  if (!f1 || !f2) return false;
  return (
    f1.getDate() === f2.getDate() &&
    f1.getMonth() === f2.getMonth() &&
    f1.getFullYear() === f2.getFullYear()
  );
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

export function ModalRangoFechas({
  visible,
  onClose,
  fechaDesde,
  fechaHasta,
  onAplicar,
  title = 'Rango de fechas',
}: ModalRangoFechasProps) {
  const tema = useTheme();
  const tokens = tema.tokens;
  const esOscuro = Boolean(tokens.esOscuro);
  const { width: ventanaAncho } = useWindowDimensions();
  const esMovil = ventanaAncho < 720;

  const [fechaInicioTemp, setFechaInicioTemp] = useState<Date | null>(null);
  const [fechaFinTemp, setFechaFinTemp] = useState<Date | null>(null);
  const [mesActual, setMesActual] = useState<number>(new Date().getMonth());
  const [anioActual, setAnioActual] = useState<number>(new Date().getFullYear());
  const [botonCerrarHover, setBotonCerrarHover] = useState(false);
  const [chipActivo, setChipActivo] = useState<string | null>(null);

  // Inicializar fechas al abrir modal
  useEffect(() => {
    if (visible) {
      const inicio = parsearFechaCadena(fechaDesde);
      const fin = parsearFechaCadena(fechaHasta);
      setFechaInicioTemp(inicio);
      setFechaFinTemp(fin);
      setChipActivo(null);

      const referencia = inicio || fin || new Date();
      setMesActual(referencia.getMonth());
      setAnioActual(referencia.getFullYear());
    }
  }, [visible, fechaDesde, fechaHasta]);

  // Cierre con Escape
  useEffect(() => {
    if (!visible) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const manejarTeclado = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', manejarTeclado);
      return () => window.removeEventListener('keydown', manejarTeclado);
    }
  }, [visible, onClose]);

  // Accesos rápidos de selección de fechas
  const aplicarSeleccionRapida = (tipo: string) => {
    const hoy = new Date();
    let inicio: Date | null = null;
    let fin: Date | null = null;

    setChipActivo(tipo);

    switch (tipo) {
      case 'hoy': {
        inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
        fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
        break;
      }
      case 'ayer': {
        inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
        fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
        break;
      }
      case 'semana': {
        const diaSemana = (hoy.getDay() + 6) % 7; // Lunes = 0
        inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - diaSemana);
        fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
        break;
      }
      case 'mes': {
        inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        fin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
        break;
      }
      case 'mes_anterior': {
        inicio = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
        fin = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
        break;
      }
      case 'anio': {
        inicio = new Date(hoy.getFullYear(), 0, 1);
        fin = new Date(hoy.getFullYear(), 11, 31);
        break;
      }
      case 'limpiar': {
        inicio = null;
        fin = null;
        break;
      }
      default:
        break;
    }

    setFechaInicioTemp(inicio);
    setFechaFinTemp(fin);
    if (inicio) {
      setMesActual(inicio.getMonth());
      setAnioActual(inicio.getFullYear());
    }
  };

  // Cuadrícula de días para el mes visible
  const diasMes = useMemo(() => {
    const primerDiaMes = new Date(anioActual, mesActual, 1);
    const ultimoDiaMes = new Date(anioActual, mesActual + 1, 0);
    const totalDias = ultimoDiaMes.getDate();

    // 0 = Lunes, 6 = Domingo
    const indiceInicio = (primerDiaMes.getDay() + 6) % 7;

    const lista: Array<{ dia: number | null; fecha: Date | null }> = [];

    for (let i = 0; i < indiceInicio; i++) {
      lista.push({ dia: null, fecha: null });
    }

    for (let d = 1; d <= totalDias; d++) {
      lista.push({
        dia: d,
        fecha: new Date(anioActual, mesActual, d),
      });
    }

    return lista;
  }, [mesActual, anioActual]);

  const navegarMes = (direccion: number) => {
    let nuevoMes = mesActual + direccion;
    let nuevoAnio = anioActual;
    if (nuevoMes < 0) {
      nuevoMes = 11;
      nuevoAnio -= 1;
    } else if (nuevoMes > 11) {
      nuevoMes = 0;
      nuevoAnio += 1;
    }
    setMesActual(nuevoMes);
    setAnioActual(nuevoAnio);
  };

  const handleSeleccionarDia = (fecha: Date) => {
    setChipActivo(null);
    if (!fechaInicioTemp || (fechaInicioTemp && fechaFinTemp)) {
      setFechaInicioTemp(fecha);
      setFechaFinTemp(null);
    } else if (fechaInicioTemp && !fechaFinTemp) {
      if (fecha.getTime() < fechaInicioTemp.getTime()) {
        setFechaFinTemp(fechaInicioTemp);
        setFechaInicioTemp(fecha);
      } else {
        setFechaFinTemp(fecha);
      }
    }
  };

  const estaEnRango = (fecha: Date): boolean => {
    if (!fechaInicioTemp || !fechaFinTemp) return false;
    const t = fecha.getTime();
    return t > fechaInicioTemp.getTime() && t < fechaFinTemp.getTime();
  };

  const handleConfirmar = () => {
    const dStr = formatearFechaCadena(fechaInicioTemp);
    const hStr = formatearFechaCadena(fechaFinTemp || fechaInicioTemp);
    onAplicar(dStr, hStr);
    onClose();
  };

  const handleLimpiarTodo = () => {
    setFechaInicioTemp(null);
    setFechaFinTemp(null);
    setChipActivo(null);
    onAplicar('', '');
    onClose();
  };

  if (!visible) return null;

  const colorFondoOverlay = hexAColorConOpacidad(
    tokens.texto,
    esOscuro ? 0.65 : 0.50
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.overlay, { backgroundColor: colorFondoOverlay }]}>
        {/* Cierre al tocar fuera */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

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
          {/* Cabecera */}
          <View style={[styles.cabecera, { borderBottomColor: tokens.borde }]}>
            <View style={styles.cabeceraTituloFila}>
              <View style={[styles.iconoCaja, { backgroundColor: tokens.primarioSuave }]}>
                <CalendarIcon size={18} color={tokens.primario} />
              </View>
              <Text style={[styles.titulo, { color: tokens.texto }]}>{title}</Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.7}
              // @ts-ignore
              onMouseEnter={() => setBotonCerrarHover(true)}
              // @ts-ignore
              onMouseLeave={() => setBotonCerrarHover(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar selector de fecha"
              style={[
                styles.botonCerrar,
                esMovil && { minHeight: 40 },
                botonCerrarHover && { backgroundColor: tokens.superficieSuave },
              ]}
            >
              <X size={18} color={botonCerrarHover ? tokens.texto : tokens.textoSuave} />
            </TouchableOpacity>
          </View>

          {/* Accesos rápidos de selección */}
          <View style={[styles.seccionRapida, { borderBottomColor: tokens.borde }]}>
            <Text style={[styles.etiquetaRapida, { color: tokens.textoSuave }]}>
              SELECCIÓN RÁPIDA:
            </Text>
            <View style={styles.filaChips}>
              {[
                { id: 'hoy', etiqueta: 'Hoy' },
                { id: 'ayer', etiqueta: 'Ayer' },
                { id: 'semana', etiqueta: 'Esta semana' },
                { id: 'mes', etiqueta: 'Este mes' },
                { id: 'mes_anterior', etiqueta: 'Mes anterior' },
                { id: 'anio', etiqueta: 'Este año' },
              ].map((c) => {
                const activo = chipActivo === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => aplicarSeleccionRapida(c.id)}
                    style={[
                      styles.chipRapido,
                      {
                        backgroundColor: activo ? tokens.primario : tokens.superficieSuave,
                        borderColor: activo ? tokens.primario : tokens.borde,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipRapidoTexto,
                        { color: activo ? '#FFFFFF' : tokens.texto },
                      ]}
                    >
                      {c.etiqueta}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Calendario interactivo */}
          <View style={styles.cuerpoCalendario}>
            {/* Navegación de mes */}
            <View style={styles.mesBarra}>
              <TouchableOpacity
                onPress={() => navegarMes(-1)}
                style={[styles.botonNavMes, esMovil && { minHeight: 40 }, { borderColor: tokens.borde }]}
                accessibilityLabel="Mes anterior"
              >
                <ChevronLeft size={16} color={tokens.texto} />
              </TouchableOpacity>

              <Text style={[styles.mesTexto, { color: tokens.texto }]}>
                {NOMBRES_MESES[mesActual]} {anioActual}
              </Text>

              <TouchableOpacity
                onPress={() => navegarMes(1)}
                style={[styles.botonNavMes, esMovil && { minHeight: 40 }, { borderColor: tokens.borde }]}
                accessibilityLabel="Mes siguiente"
              >
                <ChevronRight size={16} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            {/* Días de la semana */}
            <View style={styles.diasSemanaFila}>
              {DIAS_SEMANA.map((d, i) => (
                <Text
                  key={i}
                  style={[
                    styles.diaSemanaTexto,
                    { color: tokens.textoSuave },
                    (i === 5 || i === 6) && { opacity: 0.7 },
                  ]}
                >
                  {d}
                </Text>
              ))}
            </View>

            {/* Días del mes */}
            <View style={styles.cuadriculaDias}>
              {diasMes.map((item, index) => {
                if (!item.dia || !item.fecha) {
                  return <View key={`vacio-${index}`} style={styles.celdaDia} />;
                }

                const fecha = item.fecha;
                const esInicio = sonMismoDia(fecha, fechaInicioTemp);
                const esFin = sonMismoDia(fecha, fechaFinTemp);
                const enRango = estaEnRango(fecha);
                const hoy = sonMismoDia(fecha, new Date());

                return (
                  <TouchableOpacity
                    key={`dia-${index}`}
                    onPress={() => handleSeleccionarDia(fecha)}
                    activeOpacity={0.7}
                    style={[
                      styles.celdaDia,
                      esMovil && { minHeight: 40 },
                      enRango && {
                        backgroundColor: tokens.primarioSuave,
                        borderRadius: 0,
                      },
                      esInicio && {
                        backgroundColor: tokens.primario,
                        borderTopLeftRadius: 18,
                        borderBottomLeftRadius: 18,
                        borderTopRightRadius: esFin ? 18 : 0,
                        borderBottomRightRadius: esFin ? 18 : 0,
                      },
                      esFin && {
                        backgroundColor: tokens.primario,
                        borderTopRightRadius: 18,
                        borderBottomRightRadius: 18,
                        borderTopLeftRadius: esInicio ? 18 : 0,
                        borderBottomLeftRadius: esInicio ? 18 : 0,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.diaNumero,
                        { color: tokens.texto },
                        hoy && !esInicio && !esFin && { fontWeight: '700', textDecorationLine: 'underline' },
                        (esInicio || esFin) && { color: '#FFFFFF', fontWeight: '700' },
                      ]}
                    >
                      {item.dia}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Resumen de fechas seleccionadas */}
            <View style={[styles.barraResumen, { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }]}>
              <View style={styles.columnaResumen}>
                <Text style={[styles.etiquetaResumen, { color: tokens.textoSuave }]}>Desde:</Text>
                <Text style={[styles.valorResumen, { color: tokens.texto }]}>
                  {formatearFechaCadena(fechaInicioTemp) || 'Sin seleccionar'}
                </Text>
              </View>
              <View style={[styles.divisorResumen, { backgroundColor: tokens.borde }]} />
              <View style={styles.columnaResumen}>
                <Text style={[styles.etiquetaResumen, { color: tokens.textoSuave }]}>Hasta:</Text>
                <Text style={[styles.valorResumen, { color: tokens.texto }]}>
                  {formatearFechaCadena(fechaFinTemp || fechaInicioTemp) || 'Sin seleccionar'}
                </Text>
              </View>
            </View>
          </View>

          {/* Pie de modal con acciones */}
          <View style={[styles.pieModal, { borderTopColor: tokens.borde }]}>
            <TouchableOpacity
              onPress={handleLimpiarTodo}
              style={[styles.botonLimpiar, { borderColor: tokens.borde }]}
              activeOpacity={0.8}
            >
              <RotateCcw size={14} color={tokens.textoSuave} />
              <Text style={[styles.botonLimpiarTexto, { color: tokens.textoSuave }]}>Limpiar</Text>
            </TouchableOpacity>

            <View style={styles.pieAccionesDerecha}>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.botonCancelar, { borderColor: tokens.borde }]}
                activeOpacity={0.8}
              >
                <Text style={[styles.botonCancelarTexto, { color: tokens.texto }]}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleConfirmar}
                style={[styles.botonAplicar, { backgroundColor: tokens.primario }]}
                activeOpacity={0.8}
              >
                <Check size={15} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={styles.botonAplicarTexto}>Aplicar período</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default ModalRangoFechas;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(3px)',
          WebkitBackdropFilter: 'blur(3px)',
        } as any)
      : {}),
  },
  tarjeta: {
    width: '100%',
    maxWidth: 480,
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  cabeceraTituloFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconoCaja: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts.bold,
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
          transition: 'background-color 150ms ease',
        } as any)
      : {}),
  },
  seccionRapida: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  etiquetaRapida: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  filaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chipRapido: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transition: 'all 150ms ease',
        } as any)
      : {}),
  },
  chipRapidoTexto: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: Fonts.medium,
  },
  cuerpoCalendario: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
  mesBarra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  botonNavMes: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  mesTexto: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts.semiBold,
  },
  diasSemanaFila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  diaSemanaTexto: {
    width: 36,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
  cuadriculaDias: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  celdaDia: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 1,
    borderRadius: 18,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  diaNumero: {
    fontSize: 13,
    fontFamily: Fonts.regular,
  },
  barraResumen: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  columnaResumen: {
    flex: 1,
  },
  divisorResumen: {
    width: 1,
    height: 24,
    marginHorizontal: 12,
  },
  etiquetaResumen: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  valorResumen: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
  },
  pieModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    flexWrap: 'wrap',
    gap: 10,
  },
  botonLimpiar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonLimpiarTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  pieAccionesDerecha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botonCancelar: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonCancelarTexto: {
    fontSize: 12,
    fontWeight: '600',
  },
  botonAplicar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonAplicarTexto: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
