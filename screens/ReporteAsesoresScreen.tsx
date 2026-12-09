import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Colors } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import { useResponsive } from '../hooks/useResponsive';
import { mockAdvisors } from '../data/mockData';
import { Award, Star, Mail, Phone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

export interface ReporteAsesoresScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export default function ReporteAsesoresScreen({ onBack }: ReporteAsesoresScreenProps) {
  const theme = useTheme();
  const tokens = theme.tokens;
  const { t } = useTranslation();
  const { isMobile } = useResponsive();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <Text style={[styles.headerTitle, { color: tokens.texto }]} numberOfLines={1}>{t('reporteAsesores.reportTitle', 'Reporte de Rendimiento Asesores')}</Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          !isMobile && styles.scrollContentGrid,
        ]}
      >
        {mockAdvisors.map(adv => (
          <View
            key={adv.id}
            style={[
              styles.card,
              !isMobile && styles.cardGrid,
            ]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.row}>
                <Image
                  source={{ uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80' }}
                  style={styles.avatar}
                />
                <View style={styles.profile}>
                  <Text style={styles.name}>{adv.name}</Text>
                  <Text style={styles.email}><Mail size={10} /> {adv.email}</Text>
                  <Text style={styles.phone}><Phone size={10} /> {adv.phone}</Text>
                </View>
              </View>
              <View style={[styles.badge, adv.active ? styles.activeBg : styles.inactiveBg]}>
                <Text style={[styles.badgeText, adv.active ? styles.activeColor : styles.inactiveColor]}>
                  {adv.active ? t('reporteAsesores.active', 'Activo') : t('reporteAsesores.inactive', 'Inactivo')}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.statsRow}>
              <View style={styles.statCol}>
                <Award size={20} color={Colors.primary} />
                <Text style={styles.statVal}>{adv.salesCount}</Text>
                <Text style={styles.statLabel}>{t('reporteAsesores.salesClosed', 'Ventas Cerradas')}</Text>
              </View>

              <View style={styles.statCol}>
                <Star size={20} color="#F59E0B" fill="#F59E0B" />
                <Text style={styles.statVal}>{adv.rating}</Text>
                <Text style={styles.statLabel}>{t('reporteAsesores.advisorRating', 'Rating Asesor')}</Text>
              </View>
            </View>
          </View>
        ))}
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
  scrollContentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  card: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 16,
  },
  cardGrid: {
    flexBasis: '48.5%',
    flexGrow: 1,
    marginBottom: 0,
    minWidth: 300,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  profile: {
    marginLeft: 12,
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textDark,
  },
  email: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  phone: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  activeBg: {
    backgroundColor: '#DCFCE7',
  },
  activeColor: {
    color: '#15803D',
  },
  inactiveBg: {
    backgroundColor: '#F1F5F9',
  },
  inactiveColor: {
    color: '#64748B',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 14,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textDark,
    marginTop: 4,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
    fontWeight: '600',
  }
});
