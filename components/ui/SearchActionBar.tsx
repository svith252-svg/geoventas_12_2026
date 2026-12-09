import React from 'react';
import {
  Pressable,
  View,
  Text,
  StyleSheet,
  StyleProp,
  ViewStyle,
  Platform,
} from 'react-native';
import { Search } from 'lucide-react-native';
import { useTheme } from '../../services/themeService';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';

export interface SearchActionBarProps {
  placeholder?: string;
  onPress: () => void;
  activeFilterCount?: number;
  rightAction?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function SearchActionBar({
  placeholder = 'Buscar...',
  onPress,
  activeFilterCount = 0,
  rightAction,
  style,
}: SearchActionBarProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;

  return (
    <View style={[styles.container, style]}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.searchTrigger,
          {
            backgroundColor: pressed ? tokens.superficieSuave : tokens.superficie,
            borderColor: pressed ? tokens.primario : tokens.borde,
            ...(Platform.OS === 'web' && tokens.sombraSuave
              ? ({ boxShadow: tokens.sombraSuave } as any)
              : {}),
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={placeholder}
      >
        <Search
          size={18}
          color={tokens.textoSuave}
          strokeWidth={2}
          style={styles.searchIcon}
        />
        <Text
          style={[styles.placeholderText, { color: tokens.textoSuave }]}
          numberOfLines={1}
        >
          {placeholder}
        </Text>

        {activeFilterCount > 0 && (
          <View
            style={[
              styles.filterBadge,
              { backgroundColor: tokens.primario },
            ]}
          >
            <Text
              style={[
                styles.filterBadgeText,
                { color: tokens.textoSobrePrimario },
              ]}
            >
              {activeFilterCount}
            </Text>
          </View>
        )}

        {Platform.OS === 'web' && (
          <View
            style={[
              styles.shortcutPill,
              {
                backgroundColor: tokens.superficieSuave,
                borderColor: tokens.borde,
              },
            ]}
          >
            <Text style={[styles.shortcutText, { color: tokens.textoSuave }]}>
              Buscar
            </Text>
          </View>
        )}
      </Pressable>

      {rightAction && <View style={styles.rightAction}>{rightAction}</View>}
    </View>
  );
}

export default SearchActionBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  searchTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: Layout.heights.button,
    borderRadius: Layout.radius.pill,
    borderWidth: 1.5,
    paddingHorizontal: 16,
  },
  searchIcon: {
    marginRight: 10,
  },
  placeholderText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 14,
  },
  filterBadge: {
    borderRadius: Layout.radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginRight: 8,
  },
  filterBadgeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
  },
  shortcutPill: {
    borderRadius: Layout.radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  shortcutText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
  },
  rightAction: {
    flexShrink: 0,
  },
});
