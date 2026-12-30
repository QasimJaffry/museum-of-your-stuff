import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ReportReason } from '@/services/db/types';
import { reportLabel } from '@/services/museum';
import { strings } from '@/strings';
import { Button, Choice, Field, Screen, spacing, Text } from '@/ui';

import { art } from '../art';
import { useDeps } from '../museum';
import { RoomHeader } from '../onboarding/pieces';

const REASONS: readonly ReportReason[] = ['offensive', 'wrong', 'other'];

/** In-app reporting of a label. The photo is sent only when the visitor ticks the box. */
export function ReportScreen() {
  const deps = useDeps();
  const { labelId } = useLocalSearchParams<{ labelId: string }>();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [includePhoto, setIncludePhoto] = useState(false);
  const [sent, setSent] = useState(false);
  const s = strings.report;

  if (sent) {
    return (
      <Screen room="object">
        <RoomHeader title={s.sentTitle} sticker={art.duck} />
        <Text accessibilityLiveRegion="polite">{s.sent}</Text>
        <View style={styles.actions}>
          <Button label={strings.acquire.close} onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen room="object">
      <RoomHeader title={s.heading} sticker={art.typewriter} />
      <Text color="inkSoft" style={styles.intro}>
        {s.intro}
      </Text>
      <View accessibilityRole="radiogroup">
        {REASONS.map((r) => (
          <Choice
            key={r}
            title={s.reasons[r]}
            selected={reason === r}
            onPress={() => setReason(r)}
          />
        ))}
      </View>
      <Field label={s.note} value={note} onChangeText={setNote} multiline maxLength={1000} />
      <Choice
        role="checkbox"
        title={s.includePhoto}
        detail={s.includePhotoHint}
        selected={includePhoto}
        onPress={() => setIncludePhoto(!includePhoto)}
      />
      <View style={styles.actions}>
        <Button
          label={s.send}
          disabled={!reason}
          onPress={() => {
            if (!reason) return;
            // Stored on the phone first; a failed send is retried later inside reportLabel.
            void reportLabel(deps, labelId, reason, note, includePhoto).then(() => setSent(true));
          }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: spacing.lg },
  actions: { marginTop: spacing.lg },
});
