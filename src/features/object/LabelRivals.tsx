import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CURATORS } from '@/core/voices';
import type { StoredLabel } from '@/services/db/types';
import { strings } from '@/strings';
import {
  Button,
  cardRadius,
  curatorColor,
  LabelCard,
  palettes,
  screenMargin,
  spacing,
  Text,
} from '@/ui';

const GAP = spacing.md;

/**
 * Every curator's label for one object, side by side to be swiped through and compared. The one
 * on display comes first; any other can be hung in its place. The next card shows at the edge so
 * the row reads as more than one.
 */
export function LabelRivals({
  labels,
  displayedId,
  onDisplay,
}: {
  labels: readonly StoredLabel[];
  displayedId: string | null;
  onDisplay: (labelId: string) => void;
}) {
  const { width } = useWindowDimensions();
  const page = Math.round((width - screenMargin * 2) * 0.86);
  const s = strings.object;
  const ordered = [...labels].sort(
    (a, b) => Number(b.id === displayedId) - Number(a.id === displayedId),
  );

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={page + GAP}
      decelerationRate="fast"
      // Bleeds to the screen's edges, so the next card is cut by the glass rather than the margin.
      style={styles.bleed}
      contentContainerStyle={styles.row}
    >
      {ordered.map((label) => {
        const onShow = label.id === displayedId;
        const curator = CURATORS[label.voice];
        return (
          <View
            key={label.id}
            style={{ width: page }}
            accessibilityLabel={`${curator.name}. ${onShow ? s.onDisplay : ''}`}
          >
            <View style={[styles.band, { backgroundColor: curatorColor[label.voice] }]}>
              <Text variant="maker" style={styles.bandText}>
                {curator.name}
              </Text>
              {onShow ? (
                <View style={[styles.stamp, { backgroundColor: palettes.day.rope }]}>
                  <Text variant="caption" color="paperInk">
                    {s.onDisplay}
                  </Text>
                </View>
              ) : null}
            </View>
            <LabelCard label={label} style={styles.card} />
            {onShow ? null : (
              <View style={styles.hang}>
                <Button kind="paper" label={s.hangThis} onPress={() => onDisplay(label.id)} />
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -screenMargin },
  row: { paddingHorizontal: screenMargin, gap: GAP },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopLeftRadius: cardRadius,
    borderTopRightRadius: cardRadius,
  },
  bandText: { color: '#FFFFFF' },
  stamp: { paddingHorizontal: spacing.md, paddingVertical: 2, borderRadius: 999 },
  card: { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  hang: { marginTop: spacing.sm, alignItems: 'flex-start' },
});
