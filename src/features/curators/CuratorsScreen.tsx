import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CURATORS, CURATOR_ORDER } from '@/core/voices';
import * as repo from '@/services/db/repo';
import { getMuseum, relabel, updateOffice } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';
import { strings } from '@/strings';
import { Choice, curatorColor, Screen, spacing, Text, useTheme } from '@/ui';

import { useDeps, useMuseumData } from '../museum';

/**
 * The four curators with three sample sentences each. With `objectId`, choosing
 * one asks for a second label for that object; otherwise it appoints the
 * museum's default curator.
 */
export function CuratorsScreen() {
  const deps = useDeps();
  const { colors } = useTheme();
  const { objectId } = useLocalSearchParams<{ objectId?: string }>();
  const [queued, setQueued] = useState(false);
  const load = useCallback(
    async (d: MuseumDeps) => ({
      museum: await getMuseum(d),
      written: objectId ? (await repo.listLabels(d.db, objectId)).map((l) => l.voice) : [],
      displayed: objectId
        ? ((await repo.getHungObject(d.db, objectId))?.label?.voice ?? null)
        : null,
    }),
    [objectId],
  );
  const data = useMuseumData(load);
  if (!data) return null;
  const s = strings.curators;

  const choose = async (voice: (typeof CURATOR_ORDER)[number]) => {
    if (!objectId) return updateOffice(deps, { defaultVoice: voice });
    if ((await relabel(deps, objectId, voice)) === 'queued') {
      setQueued(true);
      await processQueue(deps);
    }
  };

  return (
    <Screen title={objectId ? s.relabelHeading : s.heading}>
      {queued ? (
        <Text color="inkSoft" accessibilityLiveRegion="polite" style={styles.notice}>
          {s.queued}
        </Text>
      ) : null}
      {CURATOR_ORDER.map((id) => {
        const curator = CURATORS[id];
        const current = objectId ? data.displayed === id : data.museum.defaultVoice === id;
        const action = objectId
          ? data.written.includes(id)
            ? s.alreadyWritten
            : s.ask
          : s.appoint;
        return (
          <Choice key={id} title={curator.name} selected={current} onPress={() => void choose(id)}>
            <View style={styles.row}>
              <Text variant="body" color="paperInk" style={[styles.description, styles.flex]}>
                {curator.description}
              </Text>
              {/* The colour this curator's chip wears on every label they write. */}
              <View
                accessible={false}
                style={[styles.badge, { backgroundColor: curatorColor[id] }]}
              >
                <Text variant="display" style={[styles.initial, { color: colors.card }]}>
                  {initial(curator.name)}
                </Text>
              </View>
            </View>
            {curator.samples.map((sample) => (
              <Text key={sample} variant="title" color="paperInkSoft">
                {sample}
              </Text>
            ))}
            <Text variant="caption" color="paperInk" style={styles.description}>
              {current ? s.current : action}
            </Text>
          </Choice>
        );
      })}
    </Screen>
  );
}

/** "The Critic" is C. */
export const initial = (name: string) => name.split(' ').pop()?.charAt(0) ?? '';

const styles = StyleSheet.create({
  notice: { marginBottom: spacing.lg },
  description: { marginVertical: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  flex: { flex: 1 },
  badge: {
    marginTop: spacing.sm,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 20, lineHeight: 24, letterSpacing: 0 },
});
