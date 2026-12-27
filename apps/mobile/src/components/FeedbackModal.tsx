import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CoalFlowPalette } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface FeedbackModalState {
  visible: boolean;
  tone: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
  badgeText?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export function FeedbackModal({
  state,
  theme,
  onClose,
}: {
  state: FeedbackModalState;
  theme: CoalFlowPalette;
  onClose: () => void;
}) {
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.86)).current;
  const cardTranslate = useRef(new Animated.Value(18)).current;
  const iconScale = useRef(new Animated.Value(0.4)).current;
  const ringScale = useRef(new Animated.Value(0.7)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!state.visible) return;
    backdropAnim.setValue(0);
    cardScale.setValue(0.86);
    cardTranslate.setValue(18);
    iconScale.setValue(0.4);
    ringScale.setValue(0.7);
    ringOpacity.setValue(0.7);

    Animated.parallel([
      Animated.timing(backdropAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        friction: 7,
        tension: 75,
        useNativeDriver: true,
      }),
      Animated.timing(cardTranslate, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(90),
        Animated.spring(iconScale, {
          toValue: 1,
          friction: 5,
          tension: 100,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(110),
        Animated.parallel([
          Animated.timing(ringScale, {
            toValue: 1.55,
            duration: 620,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0,
            duration: 620,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();
  }, [state.visible, backdropAnim, cardScale, cardTranslate, iconScale, ringScale, ringOpacity]);

  const toneConfig: Record<
    FeedbackModalState['tone'],
    { icon: IconName; bg: string; border: string; color: string }
  > = {
    success: {
      icon: 'checkmark',
      bg: theme.primarySoft,
      border: theme.primaryBorder,
      color: theme.primary,
    },
    info: {
      icon: 'cloud-done',
      bg: theme.infoBg,
      border: theme.infoBorder,
      color: theme.infoText,
    },
    warning: {
      icon: 'cloud-offline',
      bg: theme.warnBg,
      border: theme.warnBorder,
      color: theme.warnText,
    },
    error: {
      icon: 'alert-circle',
      bg: theme.dangerBg,
      border: theme.dangerBorder,
      color: theme.dangerText,
    },
  };

  const tc = toneConfig[state.tone];

  return (
    <Modal
      visible={state.visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.backdrop, { opacity: backdropAnim }]}>
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              transform: [{ translateY: cardTranslate }, { scale: cardScale }],
            },
          ]}
        >
          <View style={[styles.accentBar, { backgroundColor: tc.color }]} />

          <View style={styles.iconStage}>
            <Animated.View
              style={[
                styles.pulseRing,
                {
                  borderColor: tc.color,
                  opacity: ringOpacity,
                  transform: [{ scale: ringScale }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.iconCircle,
                {
                  backgroundColor: tc.bg,
                  borderColor: tc.border,
                  transform: [{ scale: iconScale }],
                },
              ]}
            >
              <Ionicons name={tc.icon} size={32} color={tc.color} />
            </Animated.View>
          </View>

          <Text style={[styles.title, { color: theme.ink }]}>{state.title}</Text>

          {state.badgeText ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primaryBorder,
                },
              ]}
            >
              <Ionicons name="ticket-outline" size={14} color={theme.primaryText} />
              <Text style={[styles.badgeText, { color: theme.primaryText }]}>
                {state.badgeText}
              </Text>
            </View>
          ) : null}

          <Text style={[styles.message, { color: theme.muted }]}>{state.message}</Text>

          <View style={styles.actions}>
            {state.secondaryLabel && state.onSecondary ? (
              <TouchableOpacity
                onPress={() => {
                  const fn = state.onSecondary;
                  onClose();
                  fn?.();
                }}
                activeOpacity={0.8}
                style={[
                  styles.secondaryBtn,
                  {
                    backgroundColor: theme.dangerBg,
                    borderColor: theme.dangerBorder,
                  },
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: theme.dangerText }]}>
                  {state.secondaryLabel}
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.85}
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.primaryOn }]}>
                {state.primaryLabel || 'Done'}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    paddingBottom: 22,
  },
  accentBar: {
    width: '100%',
    height: 3,
    marginBottom: 24,
  },
  iconStage: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  pulseRing: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  message: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
    paddingHorizontal: 20,
    width: '100%',
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
