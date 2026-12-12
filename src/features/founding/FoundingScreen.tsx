import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { VoiceId } from '@/core/label/schema';
import { CURATORS, CURATOR_ORDER, DEFAULT_VOICE } from '@/core/voices';
import { foundMuseum } from '@/services/museum';
import { strings } from '@/strings';
import { Button, Choice, Field, screenMargin, spacing, Sticker, Text, useTheme } from '@/ui';

import { useDeps } from '../museum';

// A public-domain duck (see marketing/raw/objects/SOURCES.tsv), cut out as the app cuts out a photograph.
const SAMPLE = require('../../../assets/images/sample-sticker.png') as number;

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
      // Straight in: the ticket is for returning visitors, not a second door on the first day.
      router.replace('/gallery');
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

        {/* What the museum makes, before anything is asked of the visitor. */}
        <View style={styles.how}>
          <Sticker
            sticker={SAMPLE}
            description={founding.sampleDescription}
            style={styles.sample}
          />
          <View style={styles.steps}>
            {founding.steps.map((step, i) => (
              <View key={step} style={styles.step}>
                <Text
                  variant="maker"
                  color="onRope"
                  style={[styles.stepNo, { backgroundColor: colors.rope }]}
                >
                  {i + 1}
                </Text>
                <Text variant="caption" style={styles.stepText}>
                  {step}
                </Text>
              </View>
            ))}
          </View>
        </View>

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
  how: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xl },
  sample: { width: 120, transform: [{ rotate: '-8deg' }] },
  steps: { flex: 1, gap: spacing.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepNo: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    textAlign: 'center',
    textAlignVertical: 'center',
  },
  stepText: { flex: 1 },
  screen: { flex: 1 },
  content: { padding: screenMargin, paddingBottom: spacing.xxxl },
  fieldLabel: { marginTop: spacing.xxl },
  heading: { marginTop: spacing.lg, marginBottom: spacing.md },
  open: { marginTop: spacing.xl },
});
