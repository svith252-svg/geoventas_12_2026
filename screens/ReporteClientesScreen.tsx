import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { Colors } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import { mockClients } from '../data/mockData';
import { Search, Phone, Mail, MapPin } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

export interface ReporteClientesScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export default function ReporteClientesScreen({ onBack }: ReporteClientesScreenProps) {
  const theme = useTheme();
  const tokens = theme.tokens;
  const { t } = useTranslation();
  const [filter, setFilter] = useState<string>('Todos');
  const [query, setQuery] = useState<string>('');

  const filtered = mockClients.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(query.toLowerCase());
    const matchesFilter = filter === 'Todos' || c.status === filter;
    return matchesSearch && matchesFilter;
  });

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'Activo': return { backgroundColor: '#D1FAE5' };
      case 'Interesado': return { backgroundColor: '#DBEAFE' };
      case 'Por Firmar': return { backgroundColor: '#FEF3C7' };
      default: return { backgroundColor: '#F1F5F9' };
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Activo': return '#047857';
      case 'Interesado': return '#1D4ED8';
      case 'Por Firmar': return '#B45309';
      default: return '#64748B';
    }
  };

  const filterOptions = [
    { key: 'Todos', label: t('common.all', 'Todos') },
    { key: 'Activo', label: t('reporteClientes.statusActive', 'Activo') },
    { key: 'Interesado', label: t('reporteClientes.statusInterested', 'Interesado') },
    { key: 'Por Firmar', label: t('reporteClientes.statusToSign', 'Por Firmar') },
    { key: 'Nuevo', label: t('reporteClientes.statusNew', 'Nuevo') },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <Text style={[styles.headerTitle, { color: tokens.texto }]} numberOfLines={1}>{t('reporteClientes.reportTitle', 'Reporte de Clientes')}</Text>
      </View>

      {/* Filter Row */}
      <View style={styles.filterSection}>
        <View style={styles.searchBar}>
          <Search size={16} color={Colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder={t('reporteClientes.searchPlaceholder', 'Buscar por nombre o documento...')}
            value={query}
            onChangeText={setQuery}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          {filterOptions.map(f => (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[styles.filterChipText, filter === f.key && styles.filterChipTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {filtered.map(c => (
          <View key={c.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.name}>{c.name}</Text>
              <View style={[styles.badge, getStatusBg(c.status)]}>
                <Text style={[styles.badgeText, { color: getStatusColor(c.status) }]}>{c.status}</Text>
              </View>
            </View>
            <View style={styles.details}>
              <View style={styles.detailRow}>
                <Phone size={13} color="#64748B" />
                <Text style={styles.detailText}>{c.phone}</Text>
              </View>
              <View style={styles.detailRow}>
                <Mail size={13} color="#64748B" />
                <Text style={styles.detailText}>{c.email}</Text>
              </View>
              <View style={styles.detailRow}>
                <MapPin size={13} color="#64748B" />
                <Text style={styles.detailText}>
                  {t('reporteClientes.interestSummary', 'Interés: Lote {{lot}} (Proy: {{project}})', {
                    lot: c.lotInterested,
                    project: c.projectInterested,
                  })}
                </Text>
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
  filterSection: {
    padding: 12,
    backgroundColor: Colors.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    height: 38,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    marginLeft: 6,
    fontSize: 13,
    color: Colors.textDark,
  },
  filterScroll: {
    flexDirection: 'row',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textDark,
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
  details: {
    marginTop: 8,
    gap: 4,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 12,
    color: Colors.textMuted,
  }
});
