import React, { useState, useMemo, memo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StyleProp,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';
import { EmptyState } from './EmptyState';
import { useTheme } from '../../services/themeService';

export type ColumnAlign = 'left' | 'center' | 'right';

export interface ColumnDef<T> {
  key: string;
  header: string;
  width?: number;
  flex?: number;
  minWidth?: number;
  align?: ColumnAlign;
  render?: (item: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  maxVisibleRows?: number;
  rowHeight?: number;
  totalRow?: React.ReactNode;
  emptyTitle?: string;
  emptySubtitle?: string;
  onRowPress?: (item: T) => void;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  showZebra?: boolean;
}

interface RowItemProps<T> {
  item: T;
  index: number;
  columns: ColumnDef<T>[];
  rowHeight: number;
  showZebra: boolean;
  onPress?: (item: T) => void;
  tokens: any;
}

const TableRow = memo(function TableRow<T>({
  item,
  index,
  columns,
  rowHeight,
  showZebra,
  onPress,
  tokens,
}: RowItemProps<T>) {
  const [isHovered, setIsHovered] = useState(false);

  const isZebra = showZebra && index % 2 === 1;
  const rowBg = isHovered
    ? tokens.tablaFilaHover
    : isZebra
    ? tokens.tablaFilaAlterna
    : tokens.superficie;

  return (
    <TouchableOpacity
      style={[
        styles.tableRow,
        {
          height: rowHeight,
          backgroundColor: rowBg,
          borderBottomColor: tokens.tablaBorde,
        },
      ]}
      onPress={onPress ? () => onPress(item) : undefined}
      disabled={!onPress}
      activeOpacity={0.8}
      // @ts-ignore - Web mouse events
      onMouseEnter={Platform.OS === 'web' ? () => setIsHovered(true) : undefined}
      // @ts-ignore - Web mouse events
      onMouseLeave={Platform.OS === 'web' ? () => setIsHovered(false) : undefined}
    >
      {columns.map((col) => {
        const cellStyle: ViewStyle = {
          justifyContent: 'center',
          alignItems:
            col.align === 'center'
              ? 'center'
              : col.align === 'right'
              ? 'flex-end'
              : 'flex-start',
          paddingHorizontal: 8,
          ...(col.width ? { width: col.width } : col.flex ? { flex: col.flex } : {}),
          ...(col.minWidth ? { minWidth: col.minWidth } : {}),
        };

        const content = col.render
          ? col.render(item, index)
          : (item as any)[col.key] !== undefined
          ? String((item as any)[col.key])
          : '-';

        return (
          <View key={col.key} style={cellStyle}>
            {typeof content === 'string' || typeof content === 'number' ? (
              <Text
                style={[
                  styles.tdText,
                  { color: tokens.texto },
                  col.align === 'center' && styles.textCenter,
                  col.align === 'right' && [styles.textRight, styles.tabularNums],
                ]}
                numberOfLines={1}
              >
                {content}
              </Text>
            ) : (
              content
            )}
          </View>
        );
      })}
    </TouchableOpacity>
  );
}) as <T>(props: RowItemProps<T>) => React.ReactElement;

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  maxVisibleRows = 4,
  rowHeight = 54,
  totalRow,
  emptyTitle = 'No hay registros disponibles',
  emptySubtitle = 'Los datos registrados aparecerán en esta tabla.',
  onRowPress,
  style,
  containerStyle,
  showZebra = true,
}: DataTableProps<T>) {
  const { width } = useWindowDimensions();
  const isMobile = width < Layout.breakpointMobile;
  const theme = useTheme();
  const tokens = theme.tokens;

  // Calcular la altura máxima del cuerpo con scroll interno
  const maxBodyHeight = useMemo(() => {
    return maxVisibleRows ? maxVisibleRows * rowHeight : undefined;
  }, [maxVisibleRows, rowHeight]);

  const hasData = data && data.length > 0;

  // Contenido de filas de la tabla
  const rowsContent = hasData ? (
    data.map((item, index) => (
      <TableRow
        key={keyExtractor(item, index)}
        item={item}
        index={index}
        columns={columns}
        rowHeight={rowHeight}
        showZebra={showZebra}
        onPress={onRowPress}
        tokens={tokens}
      />
    ))
  ) : (
    <View style={styles.emptyContainer}>
      <EmptyState title={emptyTitle} description={emptySubtitle} />
    </View>
  );

  return (
    <View
      style={[
        styles.outerCard,
        {
          backgroundColor: tokens.superficie,
          borderColor: tokens.tablaBorde,
        },
        containerStyle,
      ]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={true}
        style={styles.horizontalScroll}
        contentContainerStyle={styles.horizontalContent}
      >
        <View style={[styles.tableContainer, style]}>
          {/* Cabecera de la tabla fija */}
          <View
            style={[
              styles.tableHeaderRow,
              {
                backgroundColor: tokens.tablaCabeceraFondo,
                borderBottomColor: tokens.tablaBorde,
              },
            ]}
          >
            {columns.map((col) => {
              const thStyle: ViewStyle = {
                justifyContent: 'center',
                alignItems:
                  col.align === 'center'
                    ? 'center'
                    : col.align === 'right'
                    ? 'flex-end'
                    : 'flex-start',
                paddingHorizontal: 8,
                ...(col.width ? { width: col.width } : col.flex ? { flex: col.flex } : {}),
                ...(col.minWidth ? { minWidth: col.minWidth } : {}),
              };

              return (
                <View key={col.key} style={thStyle}>
                  <Text
                    style={[
                      styles.thText,
                      { color: tokens.tablaCabeceraTexto },
                      col.align === 'center' && styles.textCenter,
                      col.align === 'right' && styles.textRight,
                    ]}
                    numberOfLines={1}
                  >
                    {col.header}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Cuerpo con Scroll Vertical Inteligente */}
          {hasData && maxVisibleRows && data.length > maxVisibleRows ? (
            <ScrollView
              style={[styles.bodyScrollView, { maxHeight: maxBodyHeight }]}
              showsVerticalScrollIndicator={true}
              nestedScrollEnabled={true}
            >
              {rowsContent}
            </ScrollView>
          ) : (
            <View style={styles.bodyStaticView}>{rowsContent}</View>
          )}

          {/* Fila de Totales si se proporciona */}
          {totalRow && (
            <View
              style={[
                styles.totalRowContainer,
                {
                  backgroundColor: tokens.superficieSuave,
                  borderTopColor: tokens.tablaBorde,
                },
              ]}
            >
              {totalRow}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

export default DataTable;

const styles = StyleSheet.create({
  outerCard: {
    width: '100%',
    borderRadius: Layout.radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  horizontalScroll: {
    width: '100%',
  },
  horizontalContent: {
    minWidth: '100%',
  },
  tableContainer: {
    width: '100%',
    minWidth: '100%',
    flexDirection: 'column',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    borderBottomWidth: 1,
    width: '100%',
    minWidth: '100%',
    ...(Platform.OS === 'web'
      ? {
          position: 'sticky' as any,
          top: 0,
          zIndex: 10,
        }
      : {}),
  },
  thText: {
    fontSize: 11.5,
    fontWeight: '600',
    fontFamily: Fonts.medium,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    minWidth: '100%',
    borderBottomWidth: 1,
    ...(Platform.OS === 'web'
      ? {
          transition: 'background-color 120ms ease',
        }
      : {}),
  },
  tdText: {
    fontSize: 13,
    fontWeight: '400',
    fontFamily: Fonts.regular,
  },
  textCenter: {
    textAlign: 'center',
  },
  textRight: {
    textAlign: 'right',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  bodyScrollView: {
    width: '100%',
  },
  bodyStaticView: {
    width: '100%',
  },
  emptyContainer: {
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1.5,
    paddingVertical: 10,
    width: '100%',
    minWidth: '100%',
  },
});
