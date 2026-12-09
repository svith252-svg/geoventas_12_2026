import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Colors } from '../../../constants/Colors';
import { Layout } from '../../../constants/Layout';
import { Fonts } from '../../../constants/Typography';
import { Layers, Save, Trash2 } from 'lucide-react-native';
import { AppModal, Button, SelectChip } from '../../ui';
import { ManzanaIndividualTab, ManzanaFila } from './ManzanaIndividualTab';
import { ManzanaRangoTab } from './ManzanaRangoTab';
import { Proyecto } from '../../../types';

export interface RegistroManzanaModalProps {
  visible: boolean;
  onClose: () => void;
  projects: Proyecto[];
  projectId: string;
  onSelectProject: (id: string) => void;
  // Individual state
  name: string;
  setName: (v: string) => void;
  lotsCount: string;
  setLotsCount: (v: string) => void;
  editingTempId: string | null;
  onAddOrUpdate: () => void;
  onCancelEdit: () => void;
  listaManzanas: ManzanaFila[];
  onStartEdit: (fila: ManzanaFila) => void;
  onDeleteFila: (fila: ManzanaFila) => void;
  // Rango state
  desde: string;
  setDesde: (v: string) => void;
  hasta: string;
  setHasta: (v: string) => void;
  prefijo: string;
  setPrefijo: (v: string) => void;
  casillas: string[];
  onGenerarCasillasManual: () => void;
  onCargarCasillasALista: () => void;
  // Guardado
  onLimpiarTodaLaLista: () => void;
  onSaveAll: () => void;
  isSaving: boolean;
  savingProgress: number;
  savingTotal: number;
}

export function RegistroManzanaModal({
  visible,
  onClose,
  projects,
  projectId,
  onSelectProject,
  name,
  setName,
  lotsCount,
  setLotsCount,
  editingTempId,
  onAddOrUpdate,
  onCancelEdit,
  listaManzanas,
  onStartEdit,
  onDeleteFila,
  desde,
  setDesde,
  hasta,
  setHasta,
  prefijo,
  setPrefijo,
  casillas,
  onGenerarCasillasManual,
  onCargarCasillasALista,
  onLimpiarTodaLaLista,
  onSaveAll,
  isSaving,
  savingProgress,
  savingTotal,
}: RegistroManzanaModalProps) {
  const [tab, setTab] = useState<'individual' | 'rango'>('individual');

  const currentProject = projects.find((p) => p.id === projectId) || projects[0];
  const projectTitle = currentProject?.titulo || currentProject?.title || 'Proyecto';

  const pendientesCount = listaManzanas.filter(
    (m) => !m.isExisting || (m.isExisting && m.isModified)
  ).length;

  return (
    <AppModal visible={visible} onClose={onClose} size="xl">
      <AppModal.Header
        title="Alta y Registro de Manzanas"
        subtitle={`Proyecto: ${projectTitle}`}
        icon={<Layers size={18} color={Colors.primary} />}
        onClose={onClose}
      />

      <AppModal.Body scrollable={true} style={styles.modalBody}>
        {/* Selector de Proyecto */}
        {projects.length > 1 && (
          <View style={styles.projectSection}>
            <Text style={styles.sectionLabel}>Proyecto Asignado:</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: 6 }}
            >
              {projects.map((p) => {
                const isSelected = p.id === projectId;
                const tit = p.titulo || p.title || 'Proyecto';
                return (
                  <SelectChip
                    key={p.id}
                    item={{ id: p.id, label: tit }}
                    isSelected={isSelected}
                    onSelect={(id) => onSelectProject(id as string)}
                    style={{ marginRight: 8 }}
                  />
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Barra de pestañas */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabButton, tab === 'individual' && styles.tabButtonActive]}
            onPress={() => setTab('individual')}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.tabButtonText, tab === 'individual' && styles.tabButtonTextActive]}
            >
              Individual / Lista ({listaManzanas.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, tab === 'rango' && styles.tabButtonActive]}
            onPress={() => setTab('rango')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabButtonText, tab === 'rango' && styles.tabButtonTextActive]}>
              Rango Correlativo (A-Z)
            </Text>
          </TouchableOpacity>
        </View>

        {/* Barra de progreso si está grabando */}
        {isSaving && (
          <View style={styles.progressCard}>
            <ActivityIndicator size="small" color={Colors.primary} style={{ marginRight: 10 }} />
            <Text style={styles.progressText}>
              Guardando {savingProgress} de {savingTotal} manzanas...
            </Text>
          </View>
        )}

        {/* Contenido de pestaña */}
        {tab === 'individual' ? (
          <ManzanaIndividualTab
            name={name}
            setName={setName}
            lotsCount={lotsCount}
            setLotsCount={setLotsCount}
            editingTempId={editingTempId}
            onAddOrUpdate={onAddOrUpdate}
            onCancelEdit={onCancelEdit}
            listaManzanas={listaManzanas}
            onStartEdit={onStartEdit}
            onDeleteFila={onDeleteFila}
          />
        ) : (
          <ManzanaRangoTab
            desde={desde}
            setDesde={setDesde}
            hasta={hasta}
            setHasta={setHasta}
            prefijo={prefijo}
            setPrefijo={setPrefijo}
            casillas={casillas}
            onGenerarCasillasManual={onGenerarCasillasManual}
            onCargarCasillasALista={onCargarCasillasALista}
          />
        )}
      </AppModal.Body>

      <AppModal.Footer style={styles.footerContainer}>
        <View style={styles.footerLeft}>
          {listaManzanas.length > 0 && (
            <Button
              title="Limpiar Lista"
              onPress={onLimpiarTodaLaLista}
              variant="outline"
              size="md"
              icon={<Trash2 size={16} color={Colors.colorBotonDestructivo} />}
              textStyle={{ color: Colors.colorBotonDestructivo }}
            />
          )}
        </View>

        <View style={styles.footerRight}>
          <Button
            title="Cerrar"
            variant="outline"
            onPress={onClose}
            style={{ marginRight: 10 }}
          />
          <Button
            title={`GRABAR ${pendientesCount > 0 ? pendientesCount : listaManzanas.length} MANZANAS`}
            onPress={onSaveAll}
            variant="primary"
            loading={isSaving}
            disabled={pendientesCount === 0 && listaManzanas.length === 0}
            icon={<Save size={16} color="#FFFFFF" />}
          />
        </View>
      </AppModal.Footer>
    </AppModal>
  );
}

export default RegistroManzanaModal;

const styles = StyleSheet.create({
  modalBody: {
    paddingHorizontal: 24,
    paddingVertical: 18,
  },
  projectSection: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.colorTextoPrincipal,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.colorFondoGeneral,
    borderRadius: Layout.radius.pill,
    padding: 4,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Layout.radius.pill,
  },
  tabButtonActive: {
    backgroundColor: Colors.colorSuperficie,
    ...Layout.shadows.subtle,
  },
  tabButtonText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.colorTextoSecundario,
  },
  tabButtonTextActive: {
    fontFamily: Fonts.semiBold,
    color: Colors.primary,
  },
  progressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary100,
    borderRadius: Layout.radius.md,
    padding: 12,
    marginBottom: 14,
  },
  progressText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.primary900,
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  footerLeft: {
    flex: 1,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
