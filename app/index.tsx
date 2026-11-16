import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SAMPLE_LABEL } from '@/core/label/sample';
import { strings } from '@/strings';
import { Frame, LabelCard, screenMargin, spacing, Text, useTheme } from '@/ui';

/**
 * Phase 0 specimen: the reference label from the build prompt, hung beneath an
 * empty frame. Replaced by The Gallery in phase 3.
 */
export default function Specimen() {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.wall }]}>
      <ScrollView contentContainerStyle={styles.wall}>
        <Text variant="display" accessibilityRole="header">
          {strings.app.name}
        </Text>
        <View style={styles.hanging}>
          <Frame style={styles.frame} />
          {/* The label sits below and slightly left of the frame, as in a gallery. */}
          <LabelCard label={SAMPLE_LABEL} style={styles.label} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  wall: { padding: screenMargin, paddingBottom: spacing.xxxl },
  hanging: { marginTop: spacing.xxl },
  frame: { alignSelf: 'center', width: '84%', maxWidth: 420 },
  label: { marginTop: spacing.xl, marginRight: spacing.xxl },
});
