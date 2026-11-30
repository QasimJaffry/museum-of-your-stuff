import type { ComponentProps, ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { strings } from '@/strings';

import { Gilt } from './Gilt';
import { Text } from './Text';
import { useTheme } from './theme';
import { minTouchTarget, screenMargin, spacing } from './tokens';

/** A scrolling room with an optional heading. Most screens are one of these. */
export function Screen({
  title,
  noBack = false,
  onScroll,
  children,
}: {
  title?: string;
  /** Hide the way back, for a room that is a first step rather than a place to leave. */
  noBack?: boolean;
  /** A Reanimated scroll handler, for a room whose contents move with the scroll. */
  onScroll?: ComponentProps<typeof Animated.ScrollView>['onScroll'];
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.wall }]}>
      {/* Edge-to-edge Android does not resize for the keyboard; without this a field sits behind it. */}
      {/* The Gallery's picture rail runs through every room. */}
      <View style={styles.rail}>
        <Gilt />
      </View>
      {noBack ? null : (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/gallery'))}
          accessibilityRole="button"
          accessibilityLabel={strings.nav.back}
          hitSlop={{ right: 24 }}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          {/* A brass chevron: two sides of a square, turned. */}
          <View style={[styles.chevron, { borderColor: colors.rope }]} />
          <Text color="rope" style={styles.backWord}>
            {strings.nav.back}
          </Text>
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
  content: { padding: screenMargin, paddingBottom: spacing.xxxl },
  title: { marginBottom: spacing.xl },
  rail: { height: 5, boxShadow: '0px 2px 3px rgba(0, 0, 0, 0.45)' },
  back: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingLeft: screenMargin,
    paddingRight: spacing.md,
  },
  chevron: {
    width: 10,
    aspectRatio: 1,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }],
  },
  backWord: { textTransform: 'uppercase', letterSpacing: 1.5, fontSize: 13 },
  pressed: { opacity: 0.6 },
});
