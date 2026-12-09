import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle, useWindowDimensions } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTheme } from '../../services/themeService';
import { Fonts } from '../../constants/Typography';

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  onPageChange: (page: number) => void;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  onPageChange,
  style,
  compact = true,
}: PaginationProps) {
  const { width } = useWindowDimensions();
  const isMobile = width < 720;
  const { theme } = useTheme();
  const tokens = theme.tokens;

  if (totalPages <= 1 && !totalItems) return null;

  const canPrev = page > 1;
  const canNext = page < totalPages;

  return (
    <View
      style={[
        styles.container,
        {
          borderTopColor: tokens.borde,
          backgroundColor: tokens.superficie,
        },
        compact && styles.compactContainer,
        style,
      ]}
    >
      {totalItems !== undefined && (
        <Text style={[styles.totalText, { color: tokens.textoSuave }]}>
          Total: <Text style={[styles.boldText, { color: tokens.texto }]}>{totalItems}</Text> registros
        </Text>
      )}

      <View style={styles.navRow}>
        <TouchableOpacity
          style={[
            styles.btnPage,
            {
              borderColor: tokens.borde,
              backgroundColor: canPrev ? tokens.superficie : tokens.campoDeshabilitado,
            },
            !canPrev && styles.btnDisabled,
            isMobile && { minWidth: 36, minHeight: 36 },
          ]}
          hitSlop={isMobile ? 6 : undefined}
          disabled={!canPrev}
          onPress={() => onPageChange(page - 1)}
          accessibilityRole="button"
          accessibilityLabel="Página anterior"
        >
          <ChevronLeft
            size={16}
            color={canPrev ? tokens.texto : tokens.textoDeshabilitado}
          />
        </TouchableOpacity>

        <View style={styles.pageInfo}>
          <Text style={[styles.pageText, { color: tokens.textoSuave }]}>
            Pág. <Text style={[styles.boldText, { color: tokens.texto }]}>{page}</Text> de <Text style={[styles.boldText, { color: tokens.texto }]}>{Math.max(totalPages, 1)}</Text>
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.btnPage,
            {
              borderColor: tokens.borde,
              backgroundColor: canNext ? tokens.superficie : tokens.campoDeshabilitado,
            },
            !canNext && styles.btnDisabled,
            isMobile && { minWidth: 36, minHeight: 36 },
          ]}
          hitSlop={isMobile ? 6 : undefined}
          disabled={!canNext}
          onPress={() => onPageChange(page + 1)}
          accessibilityRole="button"
          accessibilityLabel="Página siguiente"
        >
          <ChevronRight
            size={16}
            color={canNext ? tokens.texto : tokens.textoDeshabilitado}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default Pagination;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderTopWidth: 1,
  },
  compactContainer: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  totalText: {
    fontSize: 12,
    fontFamily: Fonts.regular,
  },
  boldText: {
    fontWeight: '700',
    fontFamily: Fonts.semiBold,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnPage: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  pageInfo: {
    paddingHorizontal: 8,
  },
  pageText: {
    fontSize: 12,
    fontFamily: Fonts.regular,
  },
});
