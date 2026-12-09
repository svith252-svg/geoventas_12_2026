import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
} from 'react-native';
import { Colors } from '../../../constants/Colors';
import { Layout } from '../../../constants/Layout';
import { Fonts } from '../../../constants/Typography';
import { Sparkles, Layers, ArrowDownCircle } from 'lucide-react-native';
import { Input, Button } from '../../ui';

export interface ManzanaRangoTabProps {
  desde: string;
  setDesde: (v: string) => void;
  hasta: string;
  setHasta: (v: string) => void;
  prefijo: string;
  setPrefijo: (v: string) => void;
  casillas: string[];
  onGenerarCasillasManual: () => void;
  onCargarCasillasALista: () => void;
}

export function ManzanaRangoTab({
  desde,
  setDesde,
  hasta,
  setHasta,
  prefijo,
  setPrefijo,
  casillas,
  onGenerarCasillasManual,
  onCargarCasillasALista,
}: ManzanaRangoTabProps) {
  return (
    <View style={styles.container}>
      {/* Controles del Rango Correlativo */}
      <View style={styles.formCard}>
        <View style={styles.formRow}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Input
              label="Desde"
              value={desde}
              onChangeText={setDesde}
              placeholder="A"
              autoCapitalize="characters"
              required={true}
            />
          </View>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Input
              label="Hasta"
              value={hasta}
              onChangeText={setHasta}
              placeholder="Z"
              autoCapitalize="characters"
              required={true}
            />
          </View>
          <View style={{ flex: 1.2 }}>
            <Input
              label="Prefijo Opcional"
              value={prefijo}
              onChangeText={setPrefijo}
              placeholder="Mz. "
            />
          </View>
        </View>

        <View style={styles.manualActionRow}>
          <Button
            title="Generar Casillas Correlativas"
            onPress={onGenerarCasillasManual}
            variant="secondary"
            size="md"
            icon={<Sparkles size={16} color={Colors.primary} />}
          />
        </View>
      </View>

      {/* Grid de Casillas Generadas */}
      <View style={styles.previewCard}>
        <View style={styles.previewHeader}>
          <Text style={styles.previewTitle}>
            CASILLAS GENERADAS ({casillas.length})
          </Text>
          {casillas.length > 0 && (
            <Button
              title="Añadir Todas a la Lista"
              onPress={onCargarCasillasALista}
              variant="primary"
              size="sm"
              icon={<ArrowDownCircle size={15} color="#FFFFFF" />}
            />
          )}
        </View>

        {casillas.length === 0 ? (
          <View style={styles.emptyPreview}>
            <Layers size={26} color={Colors.colorTextoSecundario} />
            <Text style={styles.emptyTitle}>Casillas no generadas aún</Text>
            <Text style={styles.emptySubtitle}>
              Configura los valores de 'Desde' y 'Hasta' y pulsa el botón manual para crearlas.
            </Text>
          </View>
        ) : (
          <ScrollView style={styles.casillasScroll} contentContainerStyle={styles.casillasGrid}>
            {casillas.map((letra, idx) => (
              <View key={`${letra}-${idx}`} style={styles.casillaPill}>
                <Text
                  style={styles.casillaText}
                  {...(Platform.OS === 'web'
                    ? ({ translate: 'no', className: 'notranslate' } as any)
                    : {})}
                >
                  {prefijo.trim() ? `${prefijo.trim()} ${letra}` : letra}
                </Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

export default ManzanaRangoTab;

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
  manualActionRow: {
    alignItems: 'flex-start',
    marginTop: 4,
  },
  previewCard: {
    backgroundColor: Colors.colorSuperficie,
    borderRadius: Layout.radius.card,
    borderWidth: 1,
    borderColor: Colors.colorBordeFino,
    overflow: 'hidden',
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.colorFondoGeneral,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.colorBordeFino,
  },
  previewTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textMuted2,
    letterSpacing: 0.8,
  },
  emptyPreview: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.colorTextoPrincipal,
    marginTop: 8,
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.colorTextoSecundario,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 320,
  },
  casillasScroll: {
    maxHeight: 220,
    padding: 14,
  },
  casillasGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  casillaPill: {
    backgroundColor: Colors.primary100,
    borderRadius: Layout.radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.colorVerdeMentaClaro,
  },
  casillaText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.primary,
  },
});
