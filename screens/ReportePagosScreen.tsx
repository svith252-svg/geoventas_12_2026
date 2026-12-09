import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Colors } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import { useResponsive } from '../hooks/useResponsive';
import { mockPayments } from '../data/mockData';
import { BadgeCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

export interface ReportePagosScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export default function ReportePagosScreen({ onBack }: ReportePagosScreenProps) {
  const theme = useTheme();
  const tokens = theme.tokens;
  const { t } = useTranslation();
  const { isMobile } = useResponsive();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <Text style={[styles.headerTitle, { color: tokens.texto }]} numberOfLines={1}>{t('reportePagos.title', 'Reporte Consolidado de Pagos')}</Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          !isMobile && styles.scrollContentGrid,
        ]}
      >
        {mockPayments.map(p => (
          <View
            key={p.id}
            style={[
              styles.payCard,
              !isMobile && styles.payCardGrid,
            ]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderInfo}>
                <Text style={styles.clientName}>{p.clientName}</Text>
                <Text style={styles.lotInfo}>
                  {t('registroPago.lotWithNumber', 'Lote {{number}}', { number: p.lotNumber })} - {p.concept}
                </Text>
              </View>
              <Text style={styles.amount}>+ ${p.amount.toLocaleString()}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.cardFooter}>
              <View style={styles.statusBadge}>
                <BadgeCheck size={14} color="#15803D" />
                <Text style={styles.statusText}>{t('reportePagos.verified', 'Verificado')}</Text>
              </View>
              <Text style={styles.date}>{p.date} • {p.method}</Text>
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
    gap: 12,
  },
  payCard: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 12,
  },
  payCardGrid: {
    flexBasis: '48.5%',
    flexGrow: 1,
    marginBottom: 0,
    minWidth: 300,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardHeaderInfo: {
    flex: 1,
    minWidth: 0,
  },
  clientName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textDark,
  },
  lotInfo: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  amount: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primary,
    flexShrink: 0,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
    marginLeft: 4,
  },
  date: {
    fontSize: 11,
    color: Colors.textMuted,
    flexShrink: 1,
  }
});
