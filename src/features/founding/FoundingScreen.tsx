import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { VoiceId } from '@/core/label/schema';
import { CURATORS, CURATOR_ORDER, DEFAULT_VOICE } from '@/core/voices';
import { foundMuseum } from '@/services/museum';
import { strings } from '@/strings';
import { Button, Choice, Field, screenMargin, spacing, Text, useTheme } from '@/ui';

import { useDeps } from '../museum';

/** A name and a curator. That is the whole onboarding. */
export function FoundingScreen() {
  const deps = useDeps();
  const { colors } = useTheme();
  const [namedFor, setNamedFor] = useState('');
  const [voice, setVoice] = useState<VoiceId>(DEFAULT_VOICE);
  const [opening, setOpening] = useState(false);
  const { founding } = strings;
  const trimmed = namedFor.trim();
  const museumName = trimmed ? founding.nameTemplate(trimmed) : strings.app.name;

  const open = async () => {
    setOpening(true);
    try {
      await foundMuseum(deps, museumName, voice);
      router.replace('/');
    } finally {
      setOpening(false);
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.wall }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text variant="display" accessibilityRole="header" accessibilityLiveRegion="polite">
          {museumName}
        </Text>
        <Text color="inkSoft" style={styles.purpose}>
          {founding.purpose}
        </Text>

        <View style={styles.fieldLabel}>
          <Field
            label={founding.nameLabel}
            value={namedFor}
            onChangeText={setNamedFor}
            placeholder={founding.namePlaceholder}
            autoCapitalize="words"
            returnKeyType="done"
          />
        </View>

        <Text variant="maker" accessibilityRole="header" style={styles.heading}>
          {founding.curatorHeading}
        </Text>
        <View accessibilityRole="radiogroup">
          {CURATOR_ORDER.map((id) => (
            <Choice
              key={id}
              title={CURATORS[id].name}
              detail={CURATORS[id].samples[0]}
              selected={id === voice}
              onPress={() => setVoice(id)}
            />
          ))}
        </View>

        <View style={styles.open}>
          <Button
            label={founding.open}
            onPress={() => void open()}
            disabled={!trimmed || opening}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  purpose: { marginTop: spacing.md },
  screen: { flex: 1 },
  content: { padding: screenMargin, paddingBottom: spacing.xxxl },
  fieldLabel: { marginTop: spacing.xxl },
  heading: { marginTop: spacing.lg, marginBottom: spacing.md },
  open: { marginTop: spacing.xl },
});
