import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CURATORS, CURATOR_ORDER } from '@/core/voices';
import * as repo from '@/services/db/repo';
import { getMuseum, relabel, updateOffice } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';
import { strings } from '@/strings';
import { Choice, finishForVoice, Gilt, Screen, spacing, Text, useTheme } from '@/ui';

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
        const finish = finishForVoice[id] ?? 'gilt';
        return (
          <Choice key={id} title={curator.name} selected={current} onPress={() => void choose(id)}>
            <View style={styles.finishRow}>
              {/* A corner of the moulding this curator's work hangs in. */}
              <View style={styles.swatch} accessible={false}>
                <Gilt finish={finish} />
                <View style={[styles.swatchMat, { backgroundColor: colors.mat }]} />
              </View>
              <Text variant="caption" color="paperInkSoft" style={styles.flex}>
                {s.hangsIn(s.finishes[finish])}
              </Text>
            </View>
            <Text variant="body" color="paperInk" style={styles.description}>
              {curator.description}
            </Text>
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

const styles = StyleSheet.create({
  notice: { marginBottom: spacing.lg },
  description: { marginVertical: spacing.sm },
  finishRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  swatch: { width: 36, height: 44, padding: 6, boxShadow: '0px 3px 4px rgba(0, 0, 0, 0.35)' },
  swatchMat: { flex: 1 },
  flex: { flex: 1 },
});
