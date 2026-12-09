import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  StyleProp,
  ViewStyle,
  Platform,
} from 'react-native';
import { useTheme } from '../../services/themeService';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';

export interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  title?: string;
  subtitle?: string;
  titleRight?: React.ReactNode;
  padding?: number;
  bordered?: boolean;
}

export function Card({
  children,
  style,
  title,
  subtitle,
  titleRight,
  padding = 20,
  bordered = true,
}: CardProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tokens.superficie,
          borderColor: tokens.borde,
          borderWidth: bordered ? 1 : 0,
          padding,
          ...(Platform.OS === 'web' && tokens.sombraSuave
            ? ({ boxShadow: tokens.sombraSuave } as any)
            : {}),
        },
        style,
      ]}
    >
      {(title || titleRight) && (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {title && (
              <Text style={[styles.title, { color: tokens.texto }]}>
                {title}
              </Text>
            )}
            {subtitle && (
              <Text style={[styles.subtitle, { color: tokens.textoSuave }]}>
                {subtitle}
              </Text>
            )}
          </View>
          {titleRight && <View style={styles.headerRight}>{titleRight}</View>}
        </View>
      )}
      {children}
    </View>
  );
}

export default Card;

const styles = StyleSheet.create({
  card: {
    borderRadius: Layout.radius.card,
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    marginLeft: 12,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: 18,
    lineHeight: 24,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    marginTop: 2,
  },
});
