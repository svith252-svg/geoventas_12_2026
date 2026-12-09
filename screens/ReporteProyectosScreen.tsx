import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Colors } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import { Compass, Building2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';

export interface ReporteProyectosScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export default function ReporteProyectosScreen({ onBack, onNavigate }: ReporteProyectosScreenProps) {
  const theme = useTheme();
  const tokens = theme.tokens;
  const { t } = useTranslation();
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadProjects() {
      try {
        setIsLoading(true);
        const res = await api.getProyectos();
        if (res && res.success && res.data && res.data.length > 0) {
          const list = res.data.map((p: any) => {
            const total = p.totalLotes ?? p.totalLots ?? 100;
            const vendidos = p.lotesVendidos ?? p.soldLots ?? 0;
            const disponibles = p.lotesDisponibles ?? p.availableLots ?? (total - vendidos);
            const reservados = p.lotesReservados ?? p.reservedLots ?? 0;
            return {
              id: String(p.id),
              title: p.titulo || p.title || 'Proyecto Inmobiliario',
              location: p.ubicacion || p.location || 'Ubicación no especificada',
              totalLots: total,
              soldLots: vendidos,
              availableLots: disponibles,
              reservedLots: reservados,
            };
          });
          setProjects(list);
        } else {
          setProjects([]);
        }
      } catch (err) {
        console.warn('Error al cargar reporte de proyectos:', err);
        setProjects([]);
      } finally {
        setIsLoading(false);
      }
    }
    loadProjects();
  }, []);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <Text style={[styles.headerTitle, { color: tokens.texto }]} numberOfLines={1}>{t('reporteProyectos.title', 'Reporte de Proyectos')}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {isLoading ? (
          <View style={{ padding: 48, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={{ marginTop: 12, color: Colors.textSecondary, fontSize: 14 }}>Cargando reporte de proyectos...</Text>
          </View>
        ) : projects.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Building2 size={48} color="#94A3B8" style={{ marginBottom: 16 }} />
            <Text style={styles.emptyTitle}>Base de Datos Limpia: Sin Proyectos</Text>
            <Text style={styles.emptyText}>
              No se encontraron proyectos registrados en el sistema. Al registrar nuevos proyectos aparecerán aquí detallados con sus métricas.
            </Text>
            {onNavigate && (
              <TouchableOpacity
                style={styles.btnCrear}
                onPress={() => onNavigate('RegistroProyecto')}
              >
                <Text style={styles.btnCrearText}>Registrar Proyecto</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          projects.map(p => {
            const total = p.totalLots || 1;
            const pct = Math.round((p.soldLots / total) * 100);
            return (
              <View key={p.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.cardTitle}>{p.title}</Text>
                    <Text style={styles.cardLocation}>{p.location}</Text>
                  </View>
                  <Compass size={20} color={Colors.primary} />
                </View>

                <View style={styles.row}>
                  <View style={styles.col}>
                    <Text style={styles.labelSmall}>{t('reporteProyectos.totalLots', 'Total Lotes')}</Text>
                    <Text style={styles.valueMedium}>{p.totalLots}</Text>
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.labelSmall}>{t('reporteProyectos.sold', 'Vendidos')}</Text>
                    <Text style={[styles.valueMedium, { color: Colors.primary }]}>{p.soldLots}</Text>
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.labelSmall}>{t('reporteProyectos.available', 'Disponibles')}</Text>
                    <Text style={[styles.valueMedium, { color: Colors.tertiary }]}>{p.availableLots}</Text>
                  </View>
                </View>

                {/* Progress Bar */}
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, { width: `${pct}%` }]} />
                </View>
                <View style={styles.progressLabelRow}>
                  <Text style={styles.progressText}>{t('reporteProyectos.percentSold', '{{pct}}% vendido', { pct })}</Text>
                  <Text style={styles.progressText}>{t('reporteProyectos.reservedLots', '{{count}} reservados', { count: p.reservedLots })}</Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgLight,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    backgroundColor: Colors.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingHorizontal: 12,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textDark,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textDark,
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 36,
    alignItems: 'center',
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 400,
    marginBottom: 20,
    lineHeight: 20,
  },
  btnCrear: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  btnCrearText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  card: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textDark,
  },
  cardLocation: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
  },
  col: {
    flex: 1,
  },
  labelSmall: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  valueMedium: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textDark,
    marginTop: 2,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    marginTop: 16,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  progressText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
  }
});
