import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, useWindowDimensions } from 'react-native';
import { Colors } from '../constants/Colors';
import type { TokensTema } from '../constants/Colors';
import { mockClients, mockAdvisors } from '../data/mockData';
import { Search, Plus, Phone, MessageSquare, Award, Star, Mail, BarChart2, MapPin } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../services/themeService';

export interface ContactosScreenProps {
  onNavigate: (screenName: string, params?: any) => void;
}

export default function ContactosScreen({ onNavigate }: ContactosScreenProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { tokens } = useTheme();
  const compact = width < 520;
  const [activeTab, setActiveTab] = useState<'clientes' | 'asesores'>('clientes');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const handleCall = (name: string, phone: string) => {
    VentanaModal.alerta(t('contactos.btnCall', 'Llamar'), t('contactos.callSimulated', 'Llamar a {{name}} al número {{phone}}', { name, phone }));
  };

  const handleWhatsApp = (name: string, phone: string) => {
    VentanaModal.alerta('WhatsApp', t('contactos.whatsappSimulated', 'Chat de WhatsApp con {{name}} ({{phone}})', { name, phone }));
  };

  const filteredClients = mockClients.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.phone.includes(searchQuery)
  );

  const filteredAdvisors = mockAdvisors.filter(a => 
    a.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getClientBadgeStyle = (status: string, palette: TokensTema) => {
    switch (status) {
      case 'Activo': return { backgroundColor: palette.exitoSuave };
      case 'Por Firmar': return { backgroundColor: palette.advertenciaSuave };
      case 'Interesado': return { backgroundColor: palette.infoSuave };
      default: return { backgroundColor: palette.superficieSuave };
    }
  };

  const getClientBadgeTextStyle = (status: string, palette: TokensTema) => {
    switch (status) {
      case 'Activo': return { color: palette.exito };
      case 'Por Firmar': return { color: palette.advertencia };
      case 'Interesado': return { color: palette.info };
      default: return { color: palette.textoSuave };
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: tokens.fondo }]}>
      {/* Selector de Pestaña */}
      <View style={[styles.tabHeader, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'clientes' && styles.tabButtonActive, activeTab === 'clientes' && { borderBottomColor: tokens.primario }]}
          onPress={() => {
            setActiveTab('clientes');
            setSearchQuery('');
          }}
        >
          <Text style={[styles.tabButtonText, { color: activeTab === 'clientes' ? tokens.primario : tokens.textoSuave }]}>
            {t('contactos.tabClients', 'Clientes')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'asesores' && styles.tabButtonActive, activeTab === 'asesores' && { borderBottomColor: tokens.primario }]}
          onPress={() => {
            setActiveTab('asesores');
            setSearchQuery('');
          }}
        >
          <Text style={[styles.tabButtonText, { color: activeTab === 'asesores' ? tokens.primario : tokens.textoSuave }]}>
            {t('contactos.tabAdvisors', 'Asesores')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Buscador */}
      <View style={[styles.searchBarContainer, compact && styles.searchBarContainerCompact]}>
        <View style={[styles.searchBar, { backgroundColor: tokens.campoFondo, borderColor: tokens.campoBorde }]}>
          <Search size={18} color={tokens.textoSuave} />
          <TextInput
            style={[styles.searchInput, { color: tokens.texto }]}
            placeholderTextColor={tokens.campoPlaceholder}
            placeholder={activeTab === 'clientes' ? t('contactos.searchClientPlaceholder', 'Buscar cliente por nombre...') : t('contactos.searchAdvisorPlaceholder', 'Buscar asesor...')}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity 
          style={[styles.plusBtn, { backgroundColor: tokens.primario }]}
          onPress={() => {
            if (activeTab === 'clientes') {
              onNavigate('RegistroCliente');
            } else {
              onNavigate('RegistroAsesor');
            }
          }}
        >
          <Plus size={20} color={tokens.textoSobrePrimario} />
        </TouchableOpacity>
      </View>

      {/* Fila de Reporte Rápido */}
      <View style={styles.reportBar}>
        <TouchableOpacity 
          style={[styles.reportLinkBtn, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
          onPress={() => {
            if (activeTab === 'clientes') {
              onNavigate('ReporteClientes');
            } else {
              onNavigate('ReporteAsesores');
            }
          }}
        >
          <BarChart2 size={15} color={tokens.primario} />
          <Text style={[styles.reportLinkText, { color: tokens.primario }]}>
            Ver Reporte Completo de {activeTab === 'clientes' ? t('contactos.tabClients', 'Clientes') : t('contactos.tabAdvisors', 'Asesores')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Lista */}
      <ScrollView contentContainerStyle={[styles.listContainer, compact && styles.listContainerCompact]}>
        {activeTab === 'clientes' ? (
          filteredClients.map(client => (
            <View key={client.id} style={[styles.contactCard, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
              <View style={[styles.cardMain, compact && styles.cardMainCompact]}>
                <View style={styles.cardIdentity}>
                  <Text style={[styles.contactName, { color: tokens.texto }]}>{client.name}</Text>
                  <View style={styles.contactDetails}>
                    <Text style={[styles.detailText, { color: tokens.textoSuave }]}><Mail size={12} color={tokens.textoSuave} /> {client.email}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <MapPin size={12} color={tokens.textoSuave} />
                      <Text style={[styles.detailText, { color: tokens.textoSuave }]}>
                        Interés: Lote {client.lotInterested} (Proy. {client.projectInterested})
                      </Text>
                    </View>
                  </View>
                </View>
                
                {/* Badge de Estado */}
                <View style={[styles.badge, getClientBadgeStyle(client.status, tokens)]}>
                  <Text style={[styles.badgeText, getClientBadgeTextStyle(client.status, tokens)]}>{client.status}</Text>
                </View>
              </View>

              {/* Botones de acción rápida */}
              <View style={[styles.actionRow, { borderTopColor: tokens.borde }]}>
                <TouchableOpacity 
                  style={[styles.actionBtn, styles.callBtn, { backgroundColor: tokens.exitoSuave }]}
                  onPress={() => handleCall(client.name, client.phone)}
                >
                  <Phone size={15} color={tokens.primario} />
                  <Text style={[styles.callBtnText, { color: tokens.primario }]}>{t('contactos.btnCall', 'Llamar')}</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.actionBtn, styles.chatBtn, { backgroundColor: tokens.primarioSuave }]}
                  onPress={() => handleWhatsApp(client.name, client.phone)}
                >
                  <MessageSquare size={15} color={tokens.acento} />
                  <Text style={[styles.chatBtnText, { color: tokens.acento }]}>{t('contactos.btnWhatsApp', 'WhatsApp')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          filteredAdvisors.map(advisor => (
            <View key={advisor.id} style={[styles.contactCard, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
              <View style={[styles.cardMain, compact && styles.cardMainCompact]}>
                <View style={styles.cardIdentity}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.contactName, { color: tokens.texto }]}>{advisor.name}</Text>
                    {advisor.id === 'a1' && (
                      <View style={[styles.meBadge, { backgroundColor: tokens.primarioSuave, borderColor: tokens.borde }]}>
                        <Text style={[styles.meBadgeText, { color: tokens.primario }]}>Tú</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.detailText, { color: tokens.textoSuave }]}><Mail size={12} color={tokens.textoSuave} /> {advisor.email}</Text>
                  
                  {/* Rating / Ventas */}
                  <View style={styles.advisorStats}>
                    <View style={styles.statItem}>
                      <Star size={12} color={tokens.advertencia} fill={tokens.advertencia} />
                      <Text style={[styles.statText, { color: tokens.texto }]}>{advisor.rating}</Text>
                    </View>
                    <View style={[styles.statItem, { marginLeft: 12 }]}>
                      <Award size={12} color={tokens.primario} />
                      <Text style={[styles.statText, { color: tokens.texto }]}>{advisor.salesCount} {t('contactos.salesClosed', 'ventas')}</Text>
                    </View>
                  </View>
                </View>

                {/* Badge Activo/Inactivo */}
                <View style={[styles.badge, { backgroundColor: advisor.active ? tokens.exitoSuave : tokens.superficieSuave }]}>
                  <Text style={[styles.badgeText, { color: advisor.active ? tokens.exito : tokens.textoSuave }]}>
                    {advisor.active ? t('common.active', 'Activo') : t('common.inactive', 'Inactivo')}
                  </Text>
                </View>
              </View>

              <View style={[styles.actionRow, { borderTopColor: tokens.borde }]}>
                <TouchableOpacity 
                  style={[styles.actionBtn, styles.callBtn, { backgroundColor: tokens.exitoSuave }]}
                  onPress={() => handleCall(advisor.name, advisor.phone)}
                >
                  <Phone size={15} color={tokens.primario} />
                  <Text style={[styles.callBtnText, { color: tokens.primario }]}>{t('contactos.btnCall', 'Llamar')}</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.actionBtn, { flex: 1, minWidth: 110, backgroundColor: tokens.superficieSuave }]}
                  onPress={() => onNavigate('GestionUsuarios')}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: tokens.texto }}>{t('common.actions', 'Gestionar')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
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
  tabHeader: {
    flexDirection: 'row',
    backgroundColor: Colors.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  tabButtonActive: {
    borderBottomWidth: 3,
    borderBottomColor: Colors.primary,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  tabButtonTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  searchBarContainer: {
    flexDirection: 'row',
    padding: 12,
    alignItems: 'center',
  },
  searchBarContainerCompact: {
    paddingHorizontal: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardBg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    height: 40,
    paddingHorizontal: 10,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    marginLeft: 6,
    fontSize: 13,
    color: Colors.textDark,
  },
  plusBtn: {
    backgroundColor: Colors.primary,
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    padding: 12,
    paddingBottom: 32,
  },
  listContainerCompact: {
    paddingHorizontal: 10,
  },
  contactCard: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 2,
  },
  cardMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    minWidth: 0,
  },
  cardMainCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
  },
  cardIdentity: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  meBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    marginLeft: 6,
    borderWidth: 0.5,
    borderColor: '#93C5FD',
  },
  meBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.tertiary,
  },
  contactName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 4,
  },
  contactDetails: {
    marginTop: 2,
  },
  detailText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  advisorStats: {
    flexDirection: 'row',
    marginTop: 6,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textDark,
    marginLeft: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  activeBadge: {
    backgroundColor: '#D1FAE5',
  },
  activeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#047857',
  },
  inactiveBadge: {
    backgroundColor: '#F3F4F6',
  },
  inactiveBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 10,
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 6,
  },
  callBtn: {
    flex: 1,
    minWidth: 110,
  },
  callBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    marginLeft: 6,
  },
  chatBtn: {
    flex: 1,
    minWidth: 110,
  },
  chatBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.tertiary,
    marginLeft: 6,
  },
  reportBar: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  reportLinkBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  }
});
