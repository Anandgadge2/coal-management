import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import type { CoalFlowPalette } from '../theme';

/**
 * Lightweight, 60fps native-driver continuous coal haulage & dispatch animation
 * matching CoalFlow's Obsidian & Industrial Amber identity.
 */
export function CoalFlowHaulAnimation({ theme }: { theme: CoalFlowPalette }) {
  const truckBounce = useRef(new Animated.Value(0)).current;
  const roadShift = useRef(new Animated.Value(0)).current;
  const nodePulse = useRef(new Animated.Value(0)).current;
  const truckGlide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const bounceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(truckBounce, {
          toValue: -2.2,
          duration: 380,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(truckBounce, {
          toValue: 0.8,
          duration: 380,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    const roadLoop = Animated.loop(
      Animated.timing(roadShift, {
        toValue: -32,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(nodePulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(nodePulse, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    const glideLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(truckGlide, {
          toValue: 1,
          duration: 3400,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(truckGlide, {
          toValue: 0,
          duration: 3400,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    );

    bounceLoop.start();
    roadLoop.start();
    pulseLoop.start();
    glideLoop.start();

    return () => {
      bounceLoop.stop();
      roadLoop.stop();
      pulseLoop.stop();
      glideLoop.stop();
    };
  }, [truckBounce, roadShift, nodePulse, truckGlide]);

  const truckX = truckGlide.interpolate({
    inputRange: [0, 1],
    outputRange: [-18, 22],
  });

  const pulseScale = nodePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.85],
  });

  const pulseOpacity = nodePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0],
  });

  const isDark = theme.mode === 'dark';
  const trackColor = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
  const cabinBody = isDark ? '#F5F5F5' : '#0F172A';
  const wheelBg = isDark ? '#070707' : '#FFFFFF';
  const cargoColor = theme.primary;
  const coalMound = isDark ? '#262626' : '#334155';

  return (
    <View
      style={[
        styles.stage,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      {/* Route Nodes (Mine -> Gate -> Plant) */}
      <View style={styles.nodesRow}>
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={styles.nodeWrap}>
            {idx === 1 ? (
              <Animated.View
                style={[
                  styles.nodeHalo,
                  {
                    backgroundColor: theme.primary,
                    opacity: pulseOpacity,
                    transform: [{ scale: pulseScale }],
                  },
                ]}
              />
            ) : null}
            <View
              style={[
                styles.nodeDot,
                {
                  backgroundColor: idx === 1 ? theme.primary : theme.surfaceSubtle,
                  borderColor: idx === 1 ? theme.primary : theme.border,
                },
              ]}
            />
          </View>
        ))}
        <View style={[styles.connectorLine, { backgroundColor: trackColor }]} />
      </View>

      {/* Gliding Coal Haul Truck */}
      <Animated.View
        style={[
          styles.truckLayer,
          {
            transform: [{ translateX: truckX }, { translateY: truckBounce }],
          },
        ]}
      >
        <Svg width={96} height={46} viewBox="0 0 96 46">
          {/* Coal load mound */}
          <Path d="M12 18 L24 9 L38 11 L52 8 L58 18 Z" fill={coalMound} />
          {/* Dump bed (Industrial Amber) */}
          <Path d="M8 17 H60 L56 32 H12 Z" fill={cargoColor} />
          <Line x1={20} y1={17} x2={20} y2={32} stroke={wheelBg} strokeOpacity={0.25} strokeWidth={1.5} />
          <Line x1={34} y1={17} x2={34} y2={32} stroke={wheelBg} strokeOpacity={0.25} strokeWidth={1.5} />
          <Line x1={48} y1={17} x2={48} y2={32} stroke={wheelBg} strokeOpacity={0.25} strokeWidth={1.5} />
          {/* Chassis */}
          <Rect x={14} y={32} width={66} height={4} rx={1.5} fill={cabinBody} opacity={0.85} />
          {/* Cabin */}
          <Path d="M62 18 H75 L82 26 V32 H62 Z" fill={cabinBody} />
          {/* Windshield */}
          <Path d="M65 21 H73.5 L78.5 26 H65 Z" fill={theme.primary} opacity={0.75} />
          {/* Headlight glow */}
          <Circle cx={83} cy={29} r={2.2} fill={theme.primary} />
          {/* Rear dual wheels */}
          <Circle cx={24} cy={37} r={6} fill={cabinBody} />
          <Circle cx={24} cy={37} r={2.6} fill={wheelBg} />
          <Circle cx={42} cy={37} r={6} fill={cabinBody} />
          <Circle cx={42} cy={37} r={2.6} fill={wheelBg} />
          {/* Front wheel */}
          <Circle cx={71} cy={37} r={6} fill={cabinBody} />
          <Circle cx={71} cy={37} r={2.6} fill={wheelBg} />
        </Svg>
      </Animated.View>

      {/* Moving Highway / Conveyor Dashes */}
      <View style={styles.roadClip}>
        <View style={[styles.roadBase, { backgroundColor: trackColor }]} />
        <Animated.View
          style={[
            styles.roadDashes,
            { transform: [{ translateX: roadShift }] },
          ]}
        >
          {Array.from({ length: 14 }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dash,
                { backgroundColor: i % 2 === 0 ? theme.primary : trackColor },
              ]}
            />
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    height: 108,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 14,
    marginBottom: 18,
  },
  nodesRow: {
    position: 'absolute',
    top: 16,
    left: 28,
    right: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  connectorLine: {
    position: 'absolute',
    left: 6,
    right: 6,
    height: 1.5,
    zIndex: 0,
  },
  nodeWrap: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  nodeHalo: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  nodeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  truckLayer: {
    zIndex: 2,
    marginBottom: 1,
  },
  roadClip: {
    width: '100%',
    height: 10,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  roadBase: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 2,
    height: 1.5,
  },
  roadDashes: {
    flexDirection: 'row',
    gap: 16,
    marginLeft: -16,
  },
  dash: {
    width: 16,
    height: 2,
    borderRadius: 1,
  },
});
