import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { strings } from '@/strings';
import { Button, screenMargin, spacing, Text, useTheme } from '@/ui';

/**
 * Shown when a room fails to open (the database will not open, or a load
 * throws). Exported as the root ErrorBoundary, so the app never closes on its
 * splash screen.
 */
export function ErrorRoom({ retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  useEffect(() => void SplashScreen.hideAsync(), []);
  return (
    <View style={[styles.room, { backgroundColor: colors.wall }]}>
      <Text variant="display" accessibilityRole="header">
        {strings.errors.closedHeading}
      </Text>
      <Text color="inkSoft" style={styles.body}>
        {strings.errors.closedBody}
      </Text>
      <Button label={strings.cataloguing.tryAgain} onPress={() => void retry()} />
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, justifyContent: 'center', padding: screenMargin },
  body: { marginTop: spacing.md, marginBottom: spacing.xl },
});
