import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Platform,
  } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { Colors } from '../../constants/Colors';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';
import { AppModal } from './AppModal';
import { ScrollBox, ScrollBoxRowType } from './ScrollBox';
import { EmptyState } from './EmptyState';

export interface SearchModalProps<T> {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  searchTerm: string;
  onSearchChange: (text: string) => void;
  placeholder?: string;
  filterComponent?: React.ReactNode;
  data: T[];
  renderItem: ({ item, index }: { item: T; index: number }) => React.ReactElement | null;
  keyExtractor: (item: T, index: number) => string;
  rowType?: ScrollBoxRowType;
  customRowHeight?: number;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function SearchModal<T>({
  visible,
  onClose,
  title,
  subtitle,
  searchTerm,
  onSearchChange,
  placeholder = 'Escribe para buscar...',
  filterComponent,
  data,
  renderItem,
  keyExtractor,
  rowType = 'card',
  customRowHeight,
  emptyTitle = 'Sin resultados',
  emptyDescription = 'Intenta con otro término o limpia los filtros.',
}: SearchModalProps<T>) {
  const inputRef = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      const timeout = setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timeout);
    }
  }, [visible]);

  return (
    <AppModal visible={visible} onClose={onClose} size="lg">
      <AppModal.Header
        title={title}
        subtitle={subtitle || `${data.length} elementos encontrados`}
        icon={<Search size={18} color={Colors.primary} />}
        onClose={onClose}
      />

      <AppModal.Body scrollable={false} style={styles.modalBody}>
        {/* Search input with autofocus and clear button */}
        <View style={styles.inputContainer}>
          <Search size={18} color={Colors.colorTextoSecundario} style={styles.inputIcon} />
          <TextInput
            ref={inputRef}
            value={searchTerm}
            onChangeText={onSearchChange}
            placeholder={placeholder}
            placeholderTextColor={Colors.colorTextoSecundario}
            style={styles.textInput}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchTerm.length > 0 && (
            <TouchableOpacity
              onPress={() => onSearchChange('')}
              style={styles.clearBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={16} color={Colors.colorTextoSecundario} />
            </TouchableOpacity>
          )}
        </View>

        {/* Optional filter chips row */}
        {filterComponent && <View style={styles.filterRow}>{filterComponent}</View>}

        {/* Results in 4-row ScrollBox */}
        <View style={styles.resultsContainer}>
          <ScrollBox
            data={data}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            rowType={rowType}
            customRowHeight={customRowHeight}
            visibleRows={4}
            emptyComponent={
              <EmptyState
                title={emptyTitle}
                description={emptyDescription}
                icon={<Search size={24} color={Colors.colorTextoSecundario} />}
              />
            }
          />
        </View>
      </AppModal.Body>

      <AppModal.Footer>
        <TouchableOpacity
          style={styles.closeFooterBtn}
          onPress={onClose}
          activeOpacity={0.8}
        >
          <Text style={styles.closeFooterBtnText}>Cerrar</Text>
        </TouchableOpacity>
      </AppModal.Footer>
    </AppModal>
  );
}

export default SearchModal;

const styles = StyleSheet.create({
  modalBody: {
    paddingHorizontal: 24,
    paddingVertical: 18,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: Layout.heights.input,
    backgroundColor: '#FFFFFF',
    borderRadius: Layout.radius.input,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: Colors.colorBordeFino,
    marginBottom: 12,
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    height: '100%',
    fontFamily: Fonts.regular,
    fontSize: Platform.select({ web: 15, default: 16 }),
    color: Colors.colorTextoPrincipal,
    backgroundColor: '#FFFFFF',
    outlineStyle: 'none' as any,
  },
  clearBtn: {
    padding: 4,
  },
  filterRow: {
    marginBottom: 12,
  },
  resultsContainer: {
    width: '100%',
  },
  closeFooterBtn: {
    height: Layout.heights.button,
    borderRadius: Layout.radius.pill,
    backgroundColor: Colors.colorFondoGeneral,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  closeFooterBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.colorTextoPrincipal,
  },
});
