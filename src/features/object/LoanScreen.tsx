import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import * as repo from '@/services/db/repo';
import { getMuseum } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import {
  Button,
  Choice,
  feel,
  LabelCard,
  palettes,
  RoomTheme,
  rooms,
  Screen,
  spacing,
  Sticker,
  Text,
  ThemeProvider,
  useTheme,
  type RoomName,
} from '@/ui';

import { useDeps, useMuseumData } from '../museum';

const OUTPUT_WIDTH = 1080;
const FORMATS = { portrait: 1350, story: 1920 } as const;
type Format = keyof typeof FORMATS;

/** The museum's own cobalt, then the painted rooms. */
const PAINTS = ['cobalt', 'object', 'poster', 'catalogue', 'night'] as const;
type Paint = (typeof PAINTS)[number];
const room = (paint: Paint): RoomName | undefined => (paint === 'cobalt' ? undefined : paint);
const swatch = (paint: Paint) => (paint === 'cobalt' ? palettes.day.wall : rooms[paint].wall);

/** The wall text makes the label too tall for the 4:5 post, so a post carrying it is 2:3. */
const outputHeight = (format: Format, wallText: boolean) =>
  format === 'portrait' && wallText ? 1620 : FORMATS[format];

/**
 * The image is laid out at this width and scaled to fit the preview, so the label's type is
 * small enough for the whole card to fit any format; the export is resampled to 1080 wide.
 */
const DESIGN_WIDTH = 440;

/** The image itself: the museum's name, the sticker, the label, and the app at the foot. */
function LoanCard({ children, museum }: { children: React.ReactNode; museum: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.wall }]}>
      <Text variant="display" color="ink" style={styles.header} numberOfLines={2}>
        {museum}
      </Text>
      <View style={styles.cardBody}>{children}</View>
      <Text variant="caption" color="inkSoft" style={styles.footer}>
        {strings.loan.madeWith}
      </Text>
    </View>
  );
}

export function LoanScreen() {
  const deps = useDeps();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(
    async (d: MuseumDeps) => ({
      object: await repo.getHungObject(d.db, id),
      museum: await getMuseum(d),
    }),
    [id],
  );
  const data = useMuseumData(load);
  const shot = useRef<HostInstance>(null);
  const [format, setFormat] = useState<Format>('portrait');
  const [paint, setPaint] = useState<Paint>('cobalt');
  const [wallText, setWallText] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewWidth, setPreviewWidth] = useState(0);
  const s = strings.loan;

  if (!data?.object?.label) return null;
  const { object, museum } = data;
  const label = object.label;
  if (!label) return null;

  const capture = () =>
    captureRef(shot, {
      format: 'png',
      width: OUTPUT_WIDTH,
      height: outputHeight(format, wallText),
      result: 'tmpfile',
      fileName: strings.loan.fileName(object.accessionNo),
    });

  const share = async () => {
    await Sharing.shareAsync(await capture(), { mimeType: 'image/png' });
  };

  const save = async () => {
    // Write-only access, asked for at the moment it is needed.
    if (!(await requestPermissionsAsync(true)).granted) {
      setNotice(s.savePermission);
      return;
    }
    await Asset.create(await capture());
    setNotice(s.saved);
  };

  const ratio = OUTPUT_WIDTH / outputHeight(format, wallText);
  return (
    // The room takes the paint chosen, so the screen previews the colour as well as the card.
    <Screen title={s.heading} room={room(paint)}>
      {/* The live preview is the very view that is captured, scaled to the screen. */}
      <View
        onLayout={(e) => setPreviewWidth(e.nativeEvent.layout.width)}
        style={[styles.preview, { aspectRatio: ratio }]}
      >
        <View
          ref={shot}
          collapsable={false}
          style={{
            width: DESIGN_WIDTH,
            height: DESIGN_WIDTH / ratio,
            transformOrigin: 'top left',
            transform: [{ scale: previewWidth / DESIGN_WIDTH }],
          }}
        >
          <ThemeProvider wall="day">
            <RoomTheme room={room(paint)}>
              <LoanCard museum={museum.name}>
                {/* The sticker takes whatever room the label leaves. */}
                <View style={styles.stickerRoom}>
                  <Sticker
                    sticker={deps.images.sticker(object.id)}
                    source={deps.images.uri(object.imagePath)}
                    description={label.title}
                    style={styles.frame}
                  />
                </View>
                <LabelCard label={label} showWallText={wallText} style={styles.label} />
              </LoanCard>
            </RoomTheme>
          </ThemeProvider>
        </View>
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

      <Text variant="maker" accessibilityRole="header" style={styles.section}>
        {s.paint}
      </Text>
      <View accessibilityRole="radiogroup" style={styles.swatches}>
        {PAINTS.map((p) => (
          <Pressable
            key={p}
            accessibilityRole="radio"
            accessibilityState={{ selected: paint === p }}
            accessibilityLabel={s.paints[p]}
            onPress={() => {
              feel.tick();
              setPaint(p);
            }}
            hitSlop={spacing.sm}
            style={[
              styles.swatch,
              { backgroundColor: swatch(p) },
              // Selected is a thick ring as well as announced, never colour alone.
              paint === p && styles.picked,
            ]}
          />
        ))}
      </View>
      <View style={styles.options}>
        {(['portrait', 'story'] as const).map((f) => (
          <View key={f} style={styles.option}>
            <Choice title={s[f]} selected={format === f} onPress={() => setFormat(f)} />
          </View>
        ))}
      </View>
      <Choice
        role="checkbox"
        title={wallText ? s.wallTextOn : s.wallTextOff}
        selected={wallText}
        onPress={() => setWallText(!wallText)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { flexDirection: 'row', gap: spacing.md },
  option: { flex: 1 },
  preview: { width: '100%', overflow: 'hidden', borderRadius: 12 },
  card: { flex: 1, padding: spacing.xl },
  header: { textAlign: 'center', fontSize: 28, lineHeight: 30, marginBottom: spacing.md },
  cardBody: { flex: 1, justifyContent: 'flex-end' },
  stickerRoom: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' },
  // Stuck on a little crooked, as it is on the wall.
  frame: { height: '100%', maxWidth: '100%', aspectRatio: 1, transform: [{ rotate: '-4deg' }] },
  label: { marginTop: spacing.md, flexShrink: 0 },
  footer: { textAlign: 'center', paddingTop: spacing.md },
  notice: { marginTop: spacing.md },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
  section: { marginTop: spacing.xl, marginBottom: spacing.md },
  swatches: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  swatch: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.25)',
  },
  picked: { borderWidth: 5, borderColor: '#FFFFFF' },
});
