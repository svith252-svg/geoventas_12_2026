import React, { useState } from 'react';
import { View, Text, StyleSheet, Platform, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { useTheme } from '../../services/themeService';
import { Fonts } from '../../constants/Typography';

export interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
  containerStyle?: StyleProp<ViewStyle>;
  tooltipStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Tooltip({
  content,
  children,
  position = 'top',
  align = 'center',
  containerStyle,
  tooltipStyle,
  textStyle,
}: TooltipProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const [visible, setVisible] = useState(false);

  return (
    <View
      style={[styles.anchor, containerStyle]}
      // @ts-ignore - Web mouse events
      onMouseEnter={Platform.OS === 'web' ? () => setVisible(true) : undefined}
      // @ts-ignore - Web mouse events
      onMouseLeave={Platform.OS === 'web' ? () => setVisible(false) : undefined}
    >
      {children}

      {visible && (
        <View
          style={[
            styles.bubble,
            {
              backgroundColor: tokens.superficieElevada,
              borderColor: tokens.borde,
              borderWidth: 1,
              ...(Platform.OS === 'web' && tokens.sombraMedia
                ? ({ boxShadow: tokens.sombraMedia } as any)
                : {}),
            },
            position === 'top' ? styles.bubbleTop : styles.bubbleBottom,
            align === 'left'
              ? styles.alignLeft
              : align === 'right'
              ? styles.alignRight
              : styles.alignCenter,
            tooltipStyle,
          ]}
        >
          <View
            style={[
              styles.arrow,
              {
                backgroundColor: tokens.superficieElevada,
              },
              position === 'top' ? styles.arrowTop : styles.arrowBottom,
              align === 'left'
                ? styles.arrowAlignLeft
                : align === 'right'
                ? styles.arrowAlignRight
                : styles.arrowAlignCenter,
            ]}
          />
          <Text style={[styles.text, { color: tokens.texto }, textStyle]}>
            {content}
          </Text>
        </View>
      )}
    </View>
  );
}

export default Tooltip;

const styles = StyleSheet.create({
  anchor: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    position: 'absolute',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    zIndex: 99999,
    maxWidth: 220,
    pointerEvents: 'none' as any,
  },
  bubbleTop: {
    bottom: '100%',
    marginBottom: 6,
  },
  bubbleBottom: {
    top: '100%',
    marginTop: 6,
  },
  alignCenter: {
    alignSelf: 'center',
  },
  alignLeft: {
    left: 0,
  },
  alignRight: {
    right: 0,
  },
  arrow: {
    position: 'absolute',
    width: 6,
    height: 6,
    transform: [{ rotate: '45deg' }],
  },
  arrowTop: {
    bottom: -3,
  },
  arrowBottom: {
    top: -3,
  },
  arrowAlignCenter: {
    alignSelf: 'center',
  },
  arrowAlignLeft: {
    left: 12,
  },
  arrowAlignRight: {
    right: 12,
  },
  text: {
    fontSize: 11,
    fontFamily: Fonts.medium,
    fontWeight: '600',
    textAlign: 'center',
  },
});
