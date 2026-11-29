import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Gilt } from './Gilt';
import { Text } from './Text';
import { useTheme } from './theme';
import { screenMargin, spacing } from './tokens';

/** A scrolling room with an optional heading. Most screens are one of these. */
export function Screen({ title, children }: { title?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.wall }]}>
      {/* Edge-to-edge Android does not resize for the keyboard; without this a field sits behind it. */}
      {/* The Gallery's picture rail runs through every room. */}
      <View style={styles.rail}>
        <Gilt />
      </View>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {title ? (
            <Text variant="display" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          ) : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: screenMargin, paddingBottom: spacing.xxxl },
  title: { marginBottom: spacing.xl },
  rail: { height: 5, boxShadow: '0px 2px 3px rgba(0, 0, 0, 0.45)' },
});
