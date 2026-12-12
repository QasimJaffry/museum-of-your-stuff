import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { CURATORS } from '@/core/voices';
import * as repo from '@/services/db/repo';
import { getMuseum } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import {
  Button,
  cardRadius,
  fontFamily,
  pillRadius,
  posterPaints,
  Screen,
  spacing,
  Sticker,
  Text,
  useTheme,
  type PosterPaint,
} from '@/ui';

import { layoutCollage } from '../gallery/collage';
import { useDeps, useMuseumData } from '../museum';
import { loadObjectViews } from '../objectStatus';

const OUTPUT = { width: 1080, height: 1920 } as const;
/** More than this and the stickers are too small to read on a phone held at arm's length. */
const MOST = 10;

async function load(d: MuseumDeps) {
  const objects = await loadObjectViews(d, await repo.listObjects(d.db));
  // Cut-outs first: they are what makes the poster.
  const chosen = [...objects]
    .sort((a, b) => Number(b.stickerUri !== null) - Number(a.stickerUri !== null))
    .slice(0, MOST);
  const oldest = objects.reduce((min, o) => Math.min(min, o.acquiredAt), d.clock.now().getTime());
  return {
    museum: await getMuseum(d),
    total: objects.length,
    rooms: (await repo.listWings(d.db)).length + 1,
    since: new Date(oldest).getFullYear(),
    chosen,
    hasNotes: objects.some((o) => o.note.trim() !== ''),
  };
}

/**
 * The whole museum on one tall poster, for a story: its name, its stickers, and a ticket stub.
 * The preview is the very view that is captured.
 */
export function PosterScreen() {
  const deps = useDeps();
  const { colors } = useTheme();
  const data = useMuseumData(load);
  const shot = useRef<HostInstance>(null);
  const [paint, setPaint] = useState<PosterPaint>('tomato');
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [area, setArea] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const s = strings.poster;

  if (!data) return null;
  const { museum, total, chosen } = data;
  const { wall, ink } = posterPaints[paint];

  const collageWidth = size.width - spacing.lg * 2;
  const collage = layoutCollage(
    chosen.map((o) => ({ ...o, size: o.label?.size ?? null })),
    Math.max(collageWidth, 0),
    // A small collection gets bigger stickers rather than a mostly empty wall.
    chosen.length === 1 ? 1 : chosen.length <= 4 ? 2 : 3,
  );
  // Shrink the whole collage, not each sticker, so it keeps its arrangement, and centre it.
  const fit = Math.min(1, area / Math.max(collage.height, 1));
  const drop = Math.max(0, (area - collage.height * fit) / 2);

  const capture = () => captureRef(shot, { format: 'png', ...OUTPUT, result: 'tmpfile' });
  const share = async () => {
    try {
      await Sharing.shareAsync(await capture(), { mimeType: 'image/png' });
    } catch {
      setNotice(s.failed);
    }
  };
  const save = async () => {
    // Write-only access, asked for at the moment it is needed.
    if (!(await requestPermissionsAsync(true)).granted) return setNotice(s.savePermission);
    try {
      await Asset.create(await capture());
      setNotice(s.saved);
    } catch {
      setNotice(s.failed);
    }
  };

  return (
    <Screen title={s.heading}>
      {total === 0 ? (
        <Text color="inkSoft">{s.empty}</Text>
      ) : (
        <>
          {/* The corners are rounded on screen only: a story image is a full rectangle. */}
          <View style={styles.frame}>
            <View
              ref={shot}
              collapsable={false}
              accessible
              accessibilityRole="image"
              accessibilityLabel={s.describe(museum.name, total)}
              onLayout={(e) => setSize(e.nativeEvent.layout)}
              style={[styles.poster, { backgroundColor: wall }]}
            >
              <View style={styles.posterTop}>
                <Text variant="caption" style={[styles.small, { color: ink }]}>
                  {s.room(1, data.rooms)}
                </Text>
                <Text variant="caption" style={[styles.small, { color: ink }]}>
                  {s.since(data.since)}
                </Text>
              </View>
              <Text
                variant="display"
                style={[styles.name, { color: ink }]}
                numberOfLines={3}
                adjustsFontSizeToFit
              >
                {museum.name}
              </Text>

              <View
                style={styles.collageArea}
                onLayout={(e) => setArea(e.nativeEvent.layout.height)}
              >
                <View
                  style={{
                    width: collageWidth,
                    height: collage.height,
                    marginTop: drop,
                    transform: [{ scale: fit }],
                    transformOrigin: 'top',
                  }}
                >
                  {collage.placed.map(({ item, x, y, size: side, rotate }) => (
                    <View
                      key={item.id}
                      style={[
                        styles.placed,
                        { left: x, top: y, width: side, transform: [{ rotate: `${rotate}deg` }] },
                      ]}
                    >
                      <Sticker
                        sticker={item.stickerUri}
                        source={deps.images.uri(item.thumbPath)}
                        description={item.label?.title}
                        style={styles.square}
                      />
                    </View>
                  ))}
                </View>
              </View>

              <View style={[styles.stub, { backgroundColor: colors.card }]}>
                <View style={styles.stubMain}>
                  <Text variant="display" color="paperInk" style={styles.stubTitle}>
                    {s.stub(total)}
                  </Text>
                  <Text variant="caption" color="paperInkSoft">
                    {s.curated(CURATORS[museum.defaultVoice].name, data.hasNotes)}
                  </Text>
                </View>
                <View style={[styles.perforation, { borderColor: colors.paperInkSoft }]} />
                <View style={styles.admit}>
                  <Text variant="caption" color="paperInk">
                    {s.admit}
                  </Text>
                  <Text variant="display" color="paperInk" style={styles.visitor}>
                    {s.visitor(total + 1)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <Text variant="maker" style={styles.paintHeading}>
            {s.paint}
          </Text>
          <View style={styles.paints} accessibilityRole="radiogroup">
            {(Object.keys(posterPaints) as PosterPaint[]).map((p) => (
              <Pressable
                key={p}
                onPress={() => setPaint(p)}
                accessibilityRole="radio"
                accessibilityLabel={s.paints[p]}
                accessibilityState={{ selected: paint === p }}
                style={[
                  styles.swatch,
                  { backgroundColor: posterPaints[p].wall, borderColor: colors.ink },
                  paint === p && styles.swatchOn,
                ]}
              />
            ))}
          </View>

          {notice ? (
            <Text color="inkSoft" accessibilityLiveRegion="polite" style={styles.notice}>
              {notice}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button label={s.share} onPress={() => void share()} />
            <Button kind="text" label={s.save} onPress={() => void save()} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: cardRadius, overflow: 'hidden' },
  poster: {
    width: '100%',
    aspectRatio: OUTPUT.width / OUTPUT.height,
    padding: spacing.lg,
  },
  posterTop: { flexDirection: 'row', justifyContent: 'space-between' },
  small: { fontFamily: fontFamily.sansBold },
  name: { fontSize: 40, lineHeight: 40, letterSpacing: -1.4, marginTop: spacing.sm },
  collageArea: { flex: 1, alignItems: 'center', marginVertical: spacing.md },
  placed: { position: 'absolute' },
  square: { aspectRatio: 1 },
  stub: {
    flexDirection: 'row',
    borderRadius: 18,
    padding: spacing.md,
    gap: spacing.md,
    alignItems: 'center',
  },
  stubMain: { flex: 1, gap: 2 },
  stubTitle: { fontSize: 18, lineHeight: 21, letterSpacing: -0.3 },
  perforation: { alignSelf: 'stretch', borderLeftWidth: 1.5, borderStyle: 'dashed' },
  admit: { alignItems: 'center' },
  visitor: { fontSize: 26, lineHeight: 28, letterSpacing: -0.5 },
  paintHeading: { marginTop: spacing.xl, marginBottom: spacing.sm },
  paints: { flexDirection: 'row', gap: spacing.md },
  swatch: { width: 48, height: 48, borderRadius: pillRadius, borderWidth: 2 },
  swatchOn: { borderWidth: 4, transform: [{ scale: 1.1 }] },
  notice: { marginTop: spacing.md },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
});
