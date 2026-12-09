import React from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, View } from 'react-native';

const flagImages: Record<string, any> = {
  es: require('../assets/flags/es.png'),
  en: require('../assets/flags/us.png'),
  us: require('../assets/flags/us.png'),
  pt: require('../assets/flags/br.png'),
  br: require('../assets/flags/br.png'),
};

export interface FlagIconProps {
  code: string;
  width?: number;
  height?: number;
  style?: StyleProp<ImageStyle>;
}

export const FlagIcon: React.FC<FlagIconProps> = ({
  code,
  width = 20,
  height = 14,
  style,
}) => {
  const normalized = (code || 'es').slice(0, 2).toLowerCase();

  // Bandera oficial de Perú (tribanda vertical roja, blanca, roja)
  if (normalized === 'pe') {
    return (
      <View style={[styles.container, styles.peruContainer, { width, height }]}>
        <View style={styles.peruRedBand} />
        <View style={styles.peruWhiteBand} />
        <View style={styles.peruRedBand} />
      </View>
    );
  }

  const source = flagImages[normalized] || flagImages.es;

  return (
    <View style={[styles.container, { width, height }]}>
      <Image
        source={source}
        style={[styles.flag, { width, height }, style]}
        resizeMode="cover"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 2.5,
    overflow: 'hidden',
    borderWidth: 0.5,
    borderColor: 'rgba(0, 0, 0, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  peruContainer: {
    flexDirection: 'row',
  },
  peruRedBand: {
    flex: 1,
    height: '100%',
    backgroundColor: '#D91023',
  },
  peruWhiteBand: {
    flex: 1,
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  flag: {
    borderRadius: 2.5,
  },
});

export default FlagIcon;
