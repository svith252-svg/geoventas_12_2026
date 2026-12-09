import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import { Fonts } from '../constants/Typography';
import { MapPin, MessageCircle, Layers, Shield } from 'lucide-react-native';
import { api } from '../services/api';
import { ProyectoPublicoDto, AsesorPublicoDto } from '../types';
import { useTheme } from '../services/themeService';

export interface VisorPublicoClienteScreenProps {
  proyectoId?: string;
  onNavigateLogin?: () => void;
}

const PREFIJO_PERU = '51';

/**
 * Normaliza el número telefónico para abrir WhatsApp con el prefijo internacional de Perú.
 */
function formatearEnlaceWhatsApp(telefono: string, mensaje: string): string {
  let digitos = telefono.replace(/\D/g, '');
  if (digitos.length === 9) {
    digitos = PREFIJO_PERU + digitos;
  }
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * Genera iniciales a partir del nombre completo del asesor.
 */
function obtenerIniciales(nombre: string): string {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0]?.toUpperCase())
    .join('');
}

/**
 * Pantalla pública de solo lectura para clientes (acceso vía escaneo QR o enlace directo).
 * Muestra únicamente:
 * - Nombre y ubicación del proyecto
 * - Rango y lista de áreas en m² de los lotes (sin precios ni estados internos)
 * - Directorio oficial de asesores comerciales con contacto directo a WhatsApp
 */
export default function VisorPublicoClienteScreen({
  proyectoId,
  onNavigateLogin,
}: VisorPublicoClienteScreenProps) {
  const { width } = useWindowDimensions();
  const { tokens } = useTheme();
  const isMobile = width < 768;

  const [loading, setLoading] = useState<boolean>(true);
  const [proyecto, setProyecto] = useState<ProyectoPublicoDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargarDatos = useCallback(async () => {
    if (!proyectoId) {
      setError('No se especificó un identificador de proyecto válido.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.getProyectoPublico(proyectoId);
      if (res.success && res.data) {
        setProyecto(res.data);
      } else {
        setError(res.message || 'No se encontró la información pública de este proyecto.');
      }
    } catch {
      setError('Ocurrió un inconveniente al consultar la información del proyecto.');
    } finally {
      setLoading(false);
    }
  }, [proyectoId]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const handleAbrirWhatsApp = (asesor: AsesorPublicoDto) => {
    const proyectoNombre = proyecto?.titulo || 'este proyecto';
    const mensaje = `Hola ${asesor.nombre}, deseo recibir información y coordinar una visita para el proyecto ${proyectoNombre}.`;
    const url = formatearEnlaceWhatsApp(asesor.telefono, mensaje);
    Linking.openURL(url).catch(() => {
      // Manejo silencioso ante navegador sin cliente de mensajería
    });
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: tokens.fondo }]}>
        <ActivityIndicator size="large" color={tokens.primario} />
        <Text style={[styles.loadingText, { color: tokens.textoSuave }]}>Cargando información del proyecto...</Text>
      </View>
    );
  }

  if (error || !proyecto) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: tokens.fondo }]}>
        <Shield size={44} color={tokens.textoSuave} />
        <Text style={[styles.errorTitle, { color: tokens.texto }]}>Proyecto no disponible</Text>
        <Text style={[styles.errorSub, { color: tokens.textoSuave }]}>{error || 'El proyecto solicitado no existe o no tiene datos públicos.'}</Text>
        <TouchableOpacity style={[styles.reloadBtn, { backgroundColor: tokens.primario }]} onPress={cargarDatos}>
          <Text style={[styles.reloadBtnText, { color: tokens.textoSobrePrimario }]}>Reintentar consulta</Text>
        </TouchableOpacity>
        {onNavigateLogin ? (
          <TouchableOpacity style={styles.loginLink} onPress={onNavigateLogin}>
            <Text style={[styles.loginLinkText, { color: tokens.primario }]}>Ingresar al sistema administrativo</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.scrollContainer, { backgroundColor: tokens.fondo }]} showsVerticalScrollIndicator={false}>
      <View style={[styles.card, isMobile && styles.cardMobile, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
        {/* Cabecera institucional */}
        <View style={styles.header}>
          <View style={[styles.badgeTipo, { backgroundColor: tokens.primarioSuave }]}>
            <Text style={[styles.badgeTipoText, { color: tokens.primario }]}>PROYECTO INMOBILIARIO</Text>
          </View>
          <Text style={[styles.titulo, { color: tokens.texto }]}>{proyecto.titulo}</Text>
          <View style={styles.ubicacionRow}>
            <MapPin size={16} color={tokens.primario} style={{ marginRight: 6 }} />
            <Text style={[styles.ubicacionText, { color: tokens.textoSuave }]}>{proyecto.ubicacion}</Text>
          </View>
          {proyecto.descripcion ? (
            <Text style={[styles.descripcionText, { color: tokens.texto }]}>{proyecto.descripcion}</Text>
          ) : null}
        </View>

        <View style={[styles.divider, { backgroundColor: tokens.borde }]} />

        {/* Sección de Áreas de los Lotes (sin precios ni datos sensibles) */}
        <View style={styles.seccion}>
          <View style={styles.seccionHeader}>
            <Layers size={18} color={tokens.primario} style={{ marginRight: 8 }} />
            <Text style={[styles.seccionTitulo, { color: tokens.texto }]}>Dimensiones y Áreas</Text>
          </View>

          <View style={styles.kpiRow}>
            <View style={[styles.kpiBox, { backgroundColor: tokens.superficieSuave }]}>
              <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Área Mínima</Text>
              <Text style={[styles.kpiValue, { color: tokens.primario }]}>
                {proyecto.areaMinM2 > 0 ? `${Math.round(proyecto.areaMinM2)} m²` : 'Por consultar'}
              </Text>
            </View>
            <View style={[styles.kpiBox, { backgroundColor: tokens.superficieSuave }]}>
              <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Área Máxima</Text>
              <Text style={[styles.kpiValue, { color: tokens.primario }]}>
                {proyecto.areaMaxM2 > 0 ? `${Math.round(proyecto.areaMaxM2)} m²` : 'Por consultar'}
              </Text>
            </View>
          </View>

          {proyecto.areasLotes && proyecto.areasLotes.length > 0 ? (
            <View style={styles.areasWrap}>
              <Text style={[styles.areasSubtitulo, { color: tokens.textoSuave }]}>Metrajes disponibles en este proyecto:</Text>
              <View style={styles.areasGrid}>
                {proyecto.areasLotes.map((area, idx) => (
                  <View key={`area-${idx}`} style={[styles.areaChip, { backgroundColor: tokens.primarioSuave, borderColor: tokens.borde }]}>
                    <Text style={[styles.areaChipText, { color: tokens.primario }]}>{Math.round(area)} m²</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>

        <View style={[styles.divider, { backgroundColor: tokens.borde }]} />

        {/* Sección de Asesores Comerciales y Contacto WhatsApp */}
        <View style={styles.seccion}>
          <View style={styles.seccionHeader}>
            <MessageCircle size={18} color={tokens.primario} style={{ marginRight: 8 }} />
            <Text style={[styles.seccionTitulo, { color: tokens.texto }]}>Contactar a un Asesor Oficial</Text>
          </View>
          <Text style={[styles.seccionSub, { color: tokens.textoSuave }]}>
            Comuníquese directamente con nuestro equipo de ventas para agendar una visita guiada.
          </Text>

          {proyecto.asesores && proyecto.asesores.length > 0 ? (
            <View style={styles.asesoresList}>
              {proyecto.asesores.map((a) => (
                <View key={a.id} style={[styles.asesorCard, isMobile && styles.asesorCardMobile, { backgroundColor: tokens.superficieSuave }]}>
                  <View style={[styles.avatar, { backgroundColor: tokens.primarioSuave }]}>
                    <Text style={[styles.avatarText, { color: tokens.primario }]}>{obtenerIniciales(a.nombre)}</Text>
                  </View>
                  <View style={styles.asesorInfo}>
                    <Text style={[styles.asesorNombre, { color: tokens.texto }]} numberOfLines={1}>
                      {a.nombre}
                    </Text>
                    <Text style={[styles.asesorCargo, { color: tokens.textoSuave }]} numberOfLines={1}>
                      {a.cargo || 'Asesor Comercial'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.waBtn, { backgroundColor: tokens.primario }]}
                    onPress={() => handleAbrirWhatsApp(a)}
                    activeOpacity={0.85}
                    accessibilityLabel={`Contactar a ${a.nombre} por WhatsApp`}
                  >
                    <MessageCircle size={16} color={tokens.textoSobrePrimario} style={{ marginRight: 6 }} />
                    <Text style={[styles.waBtnText, { color: tokens.textoSobrePrimario }]}>WhatsApp</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ) : (
            <View style={[styles.vacioAsesores, { backgroundColor: tokens.superficieSuave }]}>
              <Text style={[styles.vacioAsesoresText, { color: tokens.textoSuave }]}>
                En este momento no hay asesores comerciales disponibles para este proyecto.
              </Text>
            </View>
          )}
        </View>

        {/* Pie institucional */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: tokens.textoSuave }]}>
            Información de visualización pública orientativa · Sujeta a disponibilidad técnica
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
    backgroundColor: '#0A0F1D',
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 620,
    backgroundColor: '#111827',
    borderRadius: Layout.radius.lg,
    borderWidth: 1,
    borderColor: '#1F2937',
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
  },
  cardMobile: {
    padding: 16,
    borderRadius: Layout.radius.md,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#0A0F1D',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#94A3B8',
    fontFamily: Fonts.medium,
  },
  errorTitle: {
    marginTop: 14,
    fontSize: 18,
    color: '#F1F5F9',
    fontFamily: Fonts.bold,
  },
  errorSub: {
    marginTop: 6,
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    maxWidth: 360,
  },
  reloadBtn: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Layout.radius.sm,
  },
  reloadBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: Fonts.bold,
  },
  loginLink: {
    marginTop: 14,
  },
  loginLinkText: {
    color: '#60A5FA',
    fontSize: 12,
    fontFamily: Fonts.medium,
  },
  header: {
    marginBottom: 16,
  },
  badgeTipo: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 8,
  },
  badgeTipoText: {
    color: '#38BDF8',
    fontSize: 10,
    fontFamily: Fonts.bold,
    letterSpacing: 0.8,
  },
  titulo: {
    fontSize: 22,
    color: '#F8FAFC',
    fontFamily: Fonts.bold,
    marginBottom: 6,
  },
  ubicacionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  ubicacionText: {
    fontSize: 13,
    color: '#94A3B8',
    fontFamily: Fonts.medium,
  },
  descripcionText: {
    fontSize: 13,
    color: '#CBD5E1',
    lineHeight: 19,
    fontFamily: Fonts.regular,
  },
  divider: {
    height: 1,
    backgroundColor: '#1E293B',
    marginVertical: 20,
  },
  seccion: {
    marginBottom: 4,
  },
  seccionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  seccionTitulo: {
    fontSize: 16,
    color: '#F1F5F9',
    fontFamily: Fonts.bold,
  },
  seccionSub: {
    fontSize: 12,
    color: '#94A3B8',
    fontFamily: Fonts.regular,
    marginBottom: 14,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: Layout.radius.md,
    padding: 12,
    alignItems: 'center',
  },
  kpiLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontFamily: Fonts.medium,
    marginBottom: 4,
  },
  kpiValue: {
    fontSize: 17,
    color: '#38BDF8',
    fontFamily: Fonts.bold,
  },
  areasWrap: {
    marginTop: 4,
  },
  areasSubtitulo: {
    fontSize: 12,
    color: '#94A3B8',
    fontFamily: Fonts.medium,
    marginBottom: 8,
  },
  areasGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  areaChip: {
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Layout.radius.sm,
  },
  areaChipText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontFamily: Fonts.medium,
  },
  asesoresList: {
    gap: 10,
  },
  asesorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: Layout.radius.md,
    padding: 10,
    gap: 10,
  },
  asesorCardMobile: {
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#38BDF8',
    fontSize: 13,
    fontFamily: Fonts.bold,
  },
  asesorInfo: {
    flex: 1,
  },
  asesorNombre: {
    color: '#F8FAFC',
    fontSize: 13,
    fontFamily: Fonts.bold,
  },
  asesorCargo: {
    color: '#94A3B8',
    fontSize: 11,
    fontFamily: Fonts.regular,
  },
  waBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16A34A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Layout.radius.sm,
  },
  waBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: Fonts.bold,
  },
  vacioAsesores: {
    padding: 16,
    backgroundColor: '#1E293B',
    borderRadius: Layout.radius.md,
    alignItems: 'center',
  },
  vacioAsesoresText: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
  },
  footer: {
    marginTop: 20,
    alignItems: 'center',
  },
  footerText: {
    color: '#64748B',
    fontSize: 10,
    textAlign: 'center',
  },
});
