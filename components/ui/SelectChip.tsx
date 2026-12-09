import React from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  View,
  StyleProp,
  ViewStyle,
  TextStyle,
  useWindowDimensions,
} from 'react-native';
import { useTheme } from '../../services/themeService';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';

export interface SelectChipItem<T = string | number> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface SelectChipProps<T = string | number> {
  item?: SelectChipItem<T>;
  isSelected?: boolean;
  onSelect?: (id: T) => void;
  // Direct props for simple cases:
  label?: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  count?: number;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  size?: 'sm' | 'md';
}

export function SelectChip<T = string | number>({
  item,
  isSelected,
  onSelect,
  label,
  selected,
  onPress,
  icon,
  count,
  style,
  textStyle,
  size = 'md',
}: SelectChipProps<T>) {
  const { width } = useWindowDimensions();
  const { theme } = useTheme();
  const tokens = theme.tokens;

  const effectiveLabel = label ?? item?.label ?? '';
  const effectiveSelected = selected ?? isSelected ?? false;
  const effectiveIcon = icon ?? item?.icon;
  const effectiveCount = count ?? item?.count;

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else if (onSelect && item) {
      onSelect(item.id);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: effectiveSelected }}
      accessibilityLabel={effectiveLabel}
      style={({ pressed }) => [
        styles.chip,
        size === 'sm' ? styles.chipSm : styles.chipMd,
        size === 'sm' && width < 720 && { minHeight: 38 },
        {
          backgroundColor: effectiveSelected
            ? pressed
              ? tokens.primarioPresionado
              : tokens.primario
            : pressed
            ? tokens.superficieSuave
            : tokens.superficie,
          borderColor: effectiveSelected
            ? pressed
              ? tokens.primarioPresionado
              : tokens.primario
            : pressed
            ? tokens.primario
            : tokens.borde,
        },
        style,
      ]}
    >
      {effectiveIcon && (
        <View style={styles.iconContainer}>{effectiveIcon}</View>
      )}

      <Text
        style={[
          styles.label,
          size === 'sm' ? styles.labelSm : styles.labelMd,
          {
            color: effectiveSelected ? tokens.textoSobrePrimario : tokens.textoSuave,
          },
          textStyle,
        ]}
      >
        {effectiveLabel}
      </Text>

      {effectiveCount !== undefined && (
        <View
          style={[
            styles.countBadge,
            {
              backgroundColor: effectiveSelected
                ? tokens.primarioPresionado
                : tokens.superficieSuave,
            },
          ]}
        >
          <Text
            style={[
              styles.countText,
              {
                color: effectiveSelected
                  ? tokens.textoSobrePrimario
                  : tokens.textoSuave,
              },
            ]}
          >
            {effectiveCount}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export default SelectChip;

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Layout.radius.pill,
    borderWidth: 1.5,
  },
  chipSm: {
    height: 32,
    paddingHorizontal: 12,
  },
  chipMd: {
    height: 38,
    paddingHorizontal: 16,
  },
  iconContainer: {
    marginRight: 6,
  },
  label: {
    letterSpacing: 0.2,
  },
  labelSm: {
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
  labelMd: {
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  countBadge: {
    marginLeft: 6,
    borderRadius: Layout.radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 11,
    fontFamily: Fonts.semiBold,
  },
});
