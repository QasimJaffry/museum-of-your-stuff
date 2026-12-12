import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { fulfilledRequests, todaysRequest } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { Button, cardRadius, palettes, Screen, spacing, Text, useTheme } from '@/ui';

import { art } from '../art';
import { useMuseumData } from '../museum';
import { RoomHeader } from '../onboarding/pieces';

const load = async (d: MuseumDeps) => ({
  today: await todaysRequest(d),
  past: await fulfilledRequests(d),
});

/** Today's request and the ones the visitor answered. No streaks, no counts. */
export function RequestsScreen() {
  const { colors } = useTheme();
  const data = useMuseumData(load);
  const s = strings.requests;
  if (!data) return null;
  const { today, past } = data;

  return (
    <Screen room="poster">
      <RoomHeader title={s.heading} sticker={art.phone} />

      {/* A paper slip from the curator, with a stamp across it once answered. */}
      <View style={[styles.slip, { backgroundColor: colors.card }]}>
        <Text variant="maker" color="paperInkSoft">
          {s.today}
        </Text>
        <Text variant="display" color="paperInk" style={styles.request}>
          {today.text}
        </Text>
        {today.fulfilled ? (
          <View style={[styles.stamp, { backgroundColor: palettes.day.rope }]}>
            <Text variant="maker" color="paperInk">
              {s.fulfilled}
            </Text>
          </View>
        ) : (
          <Button
            label={strings.vocabulary.acquire}
            onPress={() => router.push({ pathname: '/acquire', params: { forRequest: '1' } })}
          />
        )}
      </View>

      <Text variant="maker" accessibilityRole="header" style={styles.heading}>
        {s.past}
      </Text>
      {past.length === 0 ? (
        <Text color="inkSoft">{s.none}</Text>
      ) : (
        past.map((request) => (
          <View key={request.dateKey} style={[styles.past, { backgroundColor: colors.mat }]}>
            <Text variant="mono" color="inkSoft">
              {request.dateKey}
            </Text>
            <Text variant="title">{request.text}</Text>
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  slip: {
    padding: spacing.xl,
    borderRadius: cardRadius,
    gap: spacing.md,
    transform: [{ rotate: '-1deg' }],
  },
  request: { marginBottom: spacing.sm },
  stamp: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    transform: [{ rotate: '-4deg' }],
  },
  heading: { marginTop: spacing.xxl, marginBottom: spacing.md },
  past: { padding: spacing.lg, borderRadius: cardRadius, marginBottom: spacing.sm, gap: 2 },
});
