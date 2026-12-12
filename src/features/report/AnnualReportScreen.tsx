import * as Sharing from 'expo-sharing';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { annualReport, reportYears } from '@/core/record';
import * as repo from '@/services/db/repo';
import { getMuseum } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { Button, cardRadius, Choice, Screen, spacing, Text, useTheme } from '@/ui';

import { useMuseumData } from '../museum';

const OUTPUT_WIDTH = 1080;

const load = async (d: MuseumDeps) => {
  const objects = await repo.listObjects(d.db);
  return {
    museum: await getMuseum(d),
    objects,
    wings: new Map((await repo.listWings(d.db)).map((wing) => [wing.id, wing.name])),
    years: reportYears(objects),
    thisYear: d.clock.now().getFullYear(),
  };
};

/**
 * The year in the museum, as a printed report. The figures come from the
 * collection; the sentences are the museum's own, so it works offline.
 */
export function AnnualReportScreen() {
  const { colors } = useTheme();
  const data = useMuseumData(load);
  const [chosen, setChosen] = useState<number | null>(null);
  const shot = useRef<HostInstance>(null);
  const s = strings.annualReport;

  const share = useCallback(async () => {
    const uri = await captureRef(shot, { format: 'png', width: OUTPUT_WIDTH, result: 'tmpfile' });
    await Sharing.shareAsync(uri, { mimeType: 'image/png' });
  }, []);

  if (!data) return null;
  const { museum, objects, wings, thisYear } = data;
  const years = data.years.includes(thisYear) ? data.years : [thisYear, ...data.years];
  const year = chosen ?? years[0] ?? thisYear;
  const report = annualReport(
    objects.map((o) => ({ ...o, materials: o.observation?.materials ?? [] })),
    year,
  );
  const titleOf = (id: string | null) => {
    const title = objects.find((o) => o.id === id)?.label?.title;
    return title ? s.titled(title) : s.untitled;
  };
  const month =
    report.busiestMonth === null
      ? null
      : new Date(year, report.busiestMonth, 1).toLocaleDateString(undefined, { month: 'long' });
  const wing =
    report.busiestWing === undefined
      ? null
      : report.busiestWing === null
        ? strings.gallery.mainHall
        : (wings.get(report.busiestWing) ?? strings.gallery.mainHall);

  const lines = [
    s.acquired(report.acquired),
    month ? s.busiestMonth(month) : null,
    wing ? s.busiestWing(wing) : null,
    report.material ? s.material(report.material) : null,
    report.firstId ? s.first(titleOf(report.firstId)) : null,
    report.latestId && report.latestId !== report.firstId
      ? s.latest(titleOf(report.latestId))
      : null,
    s.closing,
  ].filter((line): line is string => line !== null);

  return (
    <Screen title={s.open}>
      {years.length > 1 ? (
        <View style={styles.years} accessibilityLabel={s.year}>
          {years.map((y) => (
            <View key={y} style={styles.year}>
              <Choice title={String(y)} selected={y === year} onPress={() => setChosen(y)} />
            </View>
          ))}
        </View>
      ) : null}

      {/* The view shared as an image. */}
      <View ref={shot} collapsable={false} style={{ backgroundColor: colors.wall }}>
        <View style={[styles.paper, { backgroundColor: colors.card }]}>
          <Text variant="caption" color="paperInkSoft">
            {museum.name}
          </Text>
          <View style={[styles.rule, { backgroundColor: colors.paperInk }]} />
          <Text variant="display" color="paperInk" accessibilityRole="header">
            {s.heading(year)}
          </Text>
          {lines.map((line) => (
            <Text key={line} color="paperInk" style={styles.line}>
              {line}
            </Text>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <Button label={s.share} onPress={() => void share()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  years: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  year: { minWidth: 96 },
  paper: {
    margin: spacing.lg,
    padding: spacing.xl,
    borderRadius: cardRadius,
    boxShadow: '0px 8px 14px rgba(0, 0, 0, 0.35)',
  },
  rule: { minHeight: 2, marginTop: spacing.md, marginBottom: spacing.lg },
  line: { marginTop: spacing.md },
  actions: { marginTop: spacing.xl },
});
