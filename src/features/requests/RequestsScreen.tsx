import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { fulfilledRequests, todaysRequest } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { Button, Screen, spacing, Text, useTheme } from '@/ui';

import { useMuseumData } from '../museum';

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
    <Screen title={s.heading}>
      <View style={[styles.today, { borderColor: colors.rope }]}>
        <Text variant="caption" color="rope">
          {s.today}
        </Text>
        <Text variant="title">{today.text}</Text>
        {today.fulfilled ? (
          <Text variant="caption" color="rope" style={styles.gap}>
            {s.fulfilled}
          </Text>
        ) : (
          <View style={styles.gap}>
            <Button
              kind="text"
              label={strings.vocabulary.acquire}
              onPress={() => router.push({ pathname: '/acquire', params: { forRequest: '1' } })}
            />
          </View>
        )}
      </View>

      <Text variant="maker" accessibilityRole="header" style={styles.heading}>
        {s.past}
      </Text>
      {past.length === 0 ? (
        <Text color="inkSoft">{s.none}</Text>
      ) : (
        past.map((request) => (
          <View key={request.dateKey} style={styles.past}>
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
  today: { padding: spacing.lg, borderWidth: 1, borderRadius: 2 },
  gap: { marginTop: spacing.sm },
  heading: { marginTop: spacing.xxl, marginBottom: spacing.md },
  past: { marginBottom: spacing.md },
});
