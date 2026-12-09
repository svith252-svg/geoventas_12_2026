import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  StyleProp,
  ViewStyle,
  Platform,
} from 'react-native';
import { useTheme } from '../../services/themeService';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  badgeText?: string;
  badgeType?: 'success' | 'warning' | 'danger' | 'neutral';
  icon?: React.ReactNode;
  hero?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function KpiCard({
  title,
  value,
  subtitle,
  badgeText,
  badgeType = 'success',
  icon,
  hero = false,
  style,
}: KpiCardProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { width } = useWindowDimensions();
  const isDesktop = width >= Layout.breakpointTablet;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tokens.superficie,
          borderColor: hero ? tokens.primario : tokens.borde,
          ...(Platform.OS === 'web' && tokens.sombraSuave
            ? ({ boxShadow: tokens.sombraSuave } as any)
            : {}),
        },
        style,
      ]}
    >
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.title,
            { color: hero ? tokens.primario : tokens.textoSuave },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {icon && (
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: tokens.primarioSuave },
            ]}
          >
            {icon}
          </View>
        )}
      </View>

      <Text
        style={[
          isDesktop ? styles.valueDesktop : styles.valueMobile,
          { color: hero ? tokens.primario : tokens.texto },
        ]}
        numberOfLines={1}
      >
        {value}
      </Text>

      {(subtitle || badgeText) && (
        <View style={styles.footerRow}>
          {badgeText && (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor:
                    badgeType === 'success'
                      ? tokens.exitoSuave
                      : badgeType === 'warning'
                      ? tokens.advertenciaSuave
                      : badgeType === 'danger'
                      ? tokens.errorSuave
                      : tokens.superficieSuave,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  {
                    color:
                      badgeType === 'success'
                        ? tokens.exito
                        : badgeType === 'warning'
                        ? tokens.advertencia
                        : badgeType === 'danger'
                        ? tokens.error
                        : tokens.textoSuave,
                  },
                ]}
              >
                {badgeText}
              </Text>
            </View>
          )}
          {subtitle && (
            <Text
              style={[styles.subtitle, { color: tokens.textoSuave }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

export default KpiCard;

const styles = StyleSheet.create({
  card: {
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    flex: 1,
    minWidth: 180,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
    flex: 1,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  valueDesktop: {
    fontFamily: Fonts.semiBold,
    fontSize: 24,
    lineHeight: 30,
    marginBottom: 4,
    fontVariant: ['tabular-nums'],
  },
  valueMobile: {
    fontFamily: Fonts.semiBold,
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 4,
    fontVariant: ['tabular-nums'],
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  badge: {
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: Fonts.medium,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    flex: 1,
  },
});
