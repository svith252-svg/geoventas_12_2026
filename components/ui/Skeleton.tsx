import React, { useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  StyleProp,
  ViewStyle,
  Platform,
} from 'react-native';
import { Colors } from '../../constants/Colors';
import { Layout } from '../../constants/Layout';

export interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({
  width = '100%',
  height = 20,
  borderRadius = Layout.radius.md,
  style,
}: SkeletonProps) {
  const opacityAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacityAnim, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacityAnim, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacityAnim]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          width: width as any,
          height,
          borderRadius,
          opacity: opacityAnim,
        },
        style,
      ]}
    />
  );
}

export function SkeletonList({ count = 4, rowHeight = 56 }: { count?: number; rowHeight?: number }) {
  return (
    <View style={styles.listContainer}>
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={[styles.rowContainer, { height: rowHeight }]}>
          <Skeleton width={40} height={40} borderRadius={20} style={styles.avatar} />
          <View style={styles.texts}>
            <Skeleton width="60%" height={16} borderRadius={4} style={{ marginBottom: 6 }} />
            <Skeleton width="40%" height={12} borderRadius={4} />
          </View>
          <Skeleton width={70} height={24} borderRadius={12} />
        </View>
      ))}
    </View>
  );
}

export default Skeleton;

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: Colors.colorBordeFino,
  },
  listContainer: {
    width: '100%',
    paddingVertical: 8,
  },
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.colorBordeFino,
  },
  avatar: {
    marginRight: 14,
  },
  texts: {
    flex: 1,
    justifyContent: 'center',
  },
});
