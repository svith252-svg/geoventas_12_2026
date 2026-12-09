import React from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  StyleProp,
  ViewStyle,
  Platform,
} from 'react-native';
import { Colors } from '../../constants/Colors';
import { Layout } from '../../constants/Layout';

export type ScrollBoxRowType = 'table' | 'card' | 'compact' | 'custom';

export const ROW_HEIGHTS = {
  table: 56,
  card: 88,
  compact: 44,
};

export interface ScrollBoxProps<T> {
  data: T[];
  renderItem: ({ item, index }: { item: T; index: number }) => React.ReactElement | null;
  keyExtractor: (item: T, index: number) => string;
  rowType?: ScrollBoxRowType;
  customRowHeight?: number;
  visibleRows?: number;
  headerComponent?: React.ReactNode;
  headerHeight?: number;
  footerComponent?: React.ReactNode;
  loading?: boolean;
  loadingComponent?: React.ReactNode;
  emptyComponent?: React.ReactNode;
  error?: string | null;
  errorComponent?: React.ReactNode;
  onRetry?: () => void;
  ItemSeparatorComponent?: React.ComponentType<any>;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  bordered?: boolean;
}

export function ScrollBox<T>({
  data,
  renderItem,
  keyExtractor,
  rowType = 'table',
  customRowHeight,
  visibleRows = 4,
  headerComponent,
  headerHeight = 44,
  footerComponent,
  loading = false,
  loadingComponent,
  emptyComponent,
  error = null,
  errorComponent,
  ItemSeparatorComponent,
  style,
  containerStyle,
  contentContainerStyle,
  bordered = true,
}: ScrollBoxProps<T>) {
  const rowHeight = customRowHeight || ROW_HEIGHTS[rowType === 'custom' ? 'table' : rowType];
  const calculatedMaxHeight = (headerComponent ? headerHeight : 0) + (visibleRows * rowHeight) + 16;
  const effectiveStyle = containerStyle || style;

  if (loading && loadingComponent) {
    return (
      <View
        style={[
          styles.container,
          bordered && styles.bordered,
          { maxHeight: calculatedMaxHeight },
          effectiveStyle,
        ]}
      >
        {headerComponent}
        <View style={styles.stateContainer}>{loadingComponent}</View>
      </View>
    );
  }

  if (error && errorComponent) {
    return (
      <View
        style={[
          styles.container,
          bordered && styles.bordered,
          { maxHeight: calculatedMaxHeight },
          effectiveStyle,
        ]}
      >
        {headerComponent}
        <View style={styles.stateContainer}>{errorComponent}</View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        bordered && styles.bordered,
        { maxHeight: calculatedMaxHeight },
        effectiveStyle,
      ]}
    >
      {headerComponent}

      {data.length === 0 && emptyComponent ? (
        <View style={styles.stateContainer}>{emptyComponent}</View>
      ) : (
        <FlatList
          data={data}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ItemSeparatorComponent={ItemSeparatorComponent}
          ListFooterComponent={footerComponent ? <View>{footerComponent}</View> : null}
          nestedScrollEnabled={true}
          showsVerticalScrollIndicator={true}
          initialNumToRender={8}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={Platform.OS !== 'web'}
          getItemLayout={
            rowHeight
              ? (_, index) => ({
                  length: rowHeight,
                  offset: rowHeight * index,
                  index,
                })
              : undefined
          }
          style={styles.list}
          contentContainerStyle={[styles.listContent, contentContainerStyle]}
        />
      )}
    </View>
  );
}

export default ScrollBox;

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.colorSuperficie,
    borderRadius: Layout.radius.card,
    overflow: 'hidden',
    width: '100%',
    ...Layout.shadows.subtle,
  },
  bordered: {
    borderWidth: 1,
    borderColor: Colors.colorBordeFino,
  },
  list: {
    flexGrow: 0,
    width: '100%',
  },
  listContent: {
    flexGrow: 1,
  },
  stateContainer: {
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
