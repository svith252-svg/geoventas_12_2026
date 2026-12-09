import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Colors } from '../../../constants/Colors';
import { Layout } from '../../../constants/Layout';
import { Fonts } from '../../../constants/Typography';
import { Plus, RotateCcw, SquarePen, Trash2, Layers } from 'lucide-react-native';
import { Input, Button, Badge, ScrollBox } from '../../ui';

export interface ManzanaFila {
  tempId: string;
  id?: string;
  nombre: string;
  totalLotes: number;
  isExisting?: boolean;
  isModified?: boolean;
}

export interface ManzanaIndividualTabProps {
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
}

export function ManzanaIndividualTab({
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
}: ManzanaIndividualTabProps) {
  const renderFila = ({ item }: { item: ManzanaFila }) => (
    <View key={item.tempId} style={styles.row}>
      <View style={styles.leftCol}>
        <View style={styles.badgeCircle}>
          <Text
            style={styles.badgeLetter}
            {...(Platform.OS === 'web'
              ? ({ translate: 'no', className: 'notranslate' } as any)
              : {})}
          >
            {item.nombre}
          </Text>
        </View>
        <View style={styles.textContainer}>
          <Text
            style={styles.title}
            {...(Platform.OS === 'web'
              ? ({ translate: 'no', className: 'notranslate' } as any)
              : {})}
          >
            Manzana {item.nombre}
          </Text>
          <Text style={styles.subtitle}>{item.totalLotes} lotes estimados</Text>
        </View>
      </View>

      <View style={styles.rightCol}>
        {item.isExisting && (
          <Badge
            label={item.isModified ? 'Modificada' : 'En BD'}
            variant={item.isModified ? 'warning' : 'libre'}
            size="sm"
            style={{ marginRight: 6 }}
          />
        )}
        {!item.isExisting && (
          <Badge label="Pendiente" variant="reservado" size="sm" style={{ marginRight: 6 }} />
        )}

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onStartEdit(item)}
          accessibilityLabel={`Editar manzana ${item.nombre}`}
        >
          <SquarePen size={15} color={Colors.colorTextoSecundario} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.deleteBtn]}
          onPress={() => onDeleteFila(item)}
          accessibilityLabel={`Eliminar manzana ${item.nombre}`}
        >
          <Trash2 size={15} color={Colors.colorBotonDestructivo} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Formulario de adición rápida */}
      <View style={styles.formCard}>
        <View style={styles.formRow}>
          <View style={{ flex: 1.2, marginRight: 10 }}>
            <Input
              label="Nombre de la Manzana"
              value={name}
              onChangeText={setName}
              placeholder="Ej: A, B, Mz 1..."
              required={true}
            />
          </View>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Input
              label="Cant. de Lotes"
              value={lotsCount}
              onChangeText={setLotsCount}
              placeholder="40"
              keyboardType="number-pad"
              required={true}
            />
          </View>
          <View style={styles.btnCol}>
            <Button
              title={editingTempId ? 'Actualizar' : 'Agregar'}
              onPress={onAddOrUpdate}
              variant="primary"
              size="md"
              icon={
                editingTempId ? (
                  <RotateCcw size={16} color="#FFFFFF" />
                ) : (
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.4} />
                )
              }
              style={{ marginTop: 20 }}
            />
          </View>
        </View>

        {editingTempId && (
          <TouchableOpacity onPress={onCancelEdit} style={styles.cancelEditBtn}>
            <Text style={styles.cancelEditText}>Cancelar edición</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Listado dinámico en ScrollBox */}
      <View style={styles.tableCard}>
        <View style={styles.tableHeader}>
          <Text style={styles.tableHeaderTitle}>MANZANAS EN LISTA ({listaManzanas.length})</Text>
        </View>

        <ScrollBox
          data={listaManzanas}
          renderItem={renderFila}
          keyExtractor={(item) => item.tempId}
          rowType="compact"
          customRowHeight={60}
          visibleRows={4}
          bordered={false}
          emptyComponent={
            <View style={styles.emptyBox}>
              <Layers size={24} color={Colors.colorTextoSecundario} />
              <Text style={styles.emptyText}>No hay manzanas en la lista todavía.</Text>
            </View>
          }
        />
      </View>
    </View>
  );
}

export default ManzanaIndividualTab;

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  formCard: {
    backgroundColor: Colors.colorFondoGeneral,
    borderRadius: Layout.radius.card,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.colorBordeFino,
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  btnCol: {
    justifyContent: 'flex-end',
  },
  cancelEditBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingVertical: 4,
  },
  cancelEditText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.colorBotonDestructivo,
  },
  tableCard: {
    backgroundColor: Colors.colorSuperficie,
    borderRadius: Layout.radius.card,
    borderWidth: 1,
    borderColor: Colors.colorBordeFino,
    overflow: 'hidden',
  },
  tableHeader: {
    backgroundColor: Colors.colorFondoGeneral,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.colorBordeFino,
  },
  tableHeaderTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textMuted2,
    letterSpacing: 0.8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.colorBordeFino,
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  badgeCircle: {
    width: 36,
    height: 36,
    borderRadius: Layout.radius.pill,
    backgroundColor: Colors.primary100,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  badgeLetter: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.primary,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.colorTextoPrincipal,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.colorTextoSecundario,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: Layout.radius.pill,
    backgroundColor: Colors.colorFondoGeneral,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  deleteBtn: {
    backgroundColor: Colors.colorBadgeAlertaFondo,
  },
  emptyBox: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.colorTextoSecundario,
    marginTop: 8,
  },
});
