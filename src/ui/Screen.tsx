import type { ComponentProps, ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { strings } from '@/strings';

import { Text } from './Text';
import { RoomTheme, useTheme } from './theme';
import { minTouchTarget, screenMargin, spacing, type RoomName } from './tokens';

/** A scrolling room with an optional heading. Most screens are one of these. */
export function Screen({ room, ...props }: ScreenProps & { room?: RoomName }) {
  return (
    <RoomTheme room={room}>
      {/* Light walls need dark status icons. Every room says which, so none inherits the last. */}
      <StatusBar style={room && room !== 'night' ? 'dark' : 'light'} />
      <Room {...props} />
    </RoomTheme>
  );
}

interface ScreenProps {
  title?: string;
  /** Hide the way back, for a room that is a first step rather than a place to leave. */
  noBack?: boolean;
  /** A Reanimated scroll handler, for a room whose contents move with the scroll. */
  onScroll?: ComponentProps<typeof Animated.ScrollView>['onScroll'];
  children: ReactNode;
}

function Room({ title, noBack = false, onScroll, children }: ScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.wall }]}>
      {/* Edge-to-edge Android does not resize for the keyboard; without this a field sits behind it. */}
      {noBack ? null : (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/gallery'))}
          accessibilityRole="button"
          accessibilityLabel={strings.nav.back}
          style={({ pressed }) => [
            styles.back,
            { backgroundColor: colors.mat },
            pressed && styles.pressed,
          ]}
        >
          {/* A chevron: two sides of a square, turned. */}
          <View style={[styles.chevron, { borderColor: colors.ink }]} />
        </Pressable>
      )}
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <Animated.ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {title ? (
            <Text variant="display" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          ) : null}
          {children}
        </Animated.ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: screenMargin, paddingTop: spacing.sm, paddingBottom: spacing.xxxl },
  title: { marginBottom: spacing.xl },
  back: {
    marginLeft: screenMargin - spacing.xs,
    marginTop: spacing.sm,
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevron: {
    width: 12,
    aspectRatio: 1,
    marginLeft: 4,
    borderLeftWidth: 2.5,
    borderBottomWidth: 2.5,
    transform: [{ rotate: '45deg' }],
  },
  pressed: { opacity: 0.6, transform: [{ scale: 0.94 }] },
});
