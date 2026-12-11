import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState } from 'react';
import { Canvas, Line, Rect, vec } from '@shopify/react-native-skia';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { CURATORS } from '@/core/voices';
import * as repo from '@/services/db/repo';
import type { StoredLabel } from '@/services/db/types';
import { NOTE_MAX } from '@/core/record';
import { deaccession, displayLabel, getMuseum, moveToWing, setNote } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import {
  Button,
  Choice,
  Field,
  finishForVoice,
  Frame,
  type FrameFinish,
  gilt,
  LabelCard,
  Screen,
  screenMargin,
  spacing,
  Text,
  useConfirm,
  useTheme,
} from '@/ui';

import { useDeps, useMuseumData } from '../museum';
import { loadObjectViews, statusMessage } from '../objectStatus';

/** Pinch to zoom; springs back on release so the frame never stays cropped. */
function ZoomablePhoto({
  uri,
  description,
  finish,
}: {
  uri: string;
  description: string;
  finish?: FrameFinish;
}) {
  const scale = useSharedValue(1);
  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = Math.min(Math.max(event.scale, 1), 4);
    })
    .onEnd(() => {
      scale.value = withTiming(1);
    });
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <GestureDetector gesture={pinch}>
      <Animated.View style={[styles.zoom, style]}>
        <Frame source={uri} description={description} finish={finish} style={styles.frame} />
      </Animated.View>
    </GestureDetector>
  );
}

const FRAME_SHARE = 0.84;
const FRAME_MAX = 420;
const CORD_DROP = 64;

/** The hook and two cords the frame hangs from, drawn by Skia. */
function Cords() {
  const { width } = useWindowDimensions();
  const room = width - screenMargin * 2;
  const half = Math.min(room * FRAME_SHARE, FRAME_MAX) / 2;
  const centre = room / 2;
  return (
    <Canvas style={{ width: room, height: CORD_DROP }} pointerEvents="none">
      <Line
        p1={vec(centre, 6)}
        p2={vec(centre - half + 6, CORD_DROP)}
        color="rgba(30,10,8,0.85)"
        strokeWidth={1.3}
      />
      <Line
        p1={vec(centre, 6)}
        p2={vec(centre + half - 6, CORD_DROP)}
        color="rgba(30,10,8,0.85)"
        strokeWidth={1.3}
      />
      <Rect x={centre - 5} y={0} width={10} height={10} color={gilt[0]} />
    </Canvas>
  );
}

/** The words the audio guide speaks: the label in reading order. */
function spokenLabel(label: StoredLabel): string {
  return [label.title, label.maker, label.dateText, label.medium, label.wallText].join('. ');
}

export function ObjectScreen() {
  const deps = useDeps();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [speaking, setSpeaking] = useState(false);
  const [moving, setMoving] = useState(false);
  /** The note being written; null when not editing. */
  const [draftNote, setDraftNote] = useState<string | null>(null);
  const [noteSaved, setNoteSaved] = useState(false);
  const load = useCallback(
    async (d: MuseumDeps) => {
      const hung = await repo.getHungObject(d.db, id);
      if (!hung) return null;
      const [object] = await loadObjectViews(d, [hung]);
      return {
        object: object ?? { ...hung, waitingReason: null },
        labels: await repo.listLabels(d.db, id),
        wings: await repo.listWings(d.db),
        museum: await getMuseum(d),
      };
    },
    [id],
  );
  const data = useMuseumData(load);
  const s = strings.object;

  // Leaving the room stops the guide.
  useEffect(() => () => void Speech.stop(), []);

  if (data === undefined) return null;
  if (data === null) {
    return (
      <Screen>
        <Text>{s.notFound}</Text>
        <Button
          kind="text"
          label={strings.object.backToGallery}
          onPress={() => router.replace('/gallery')}
        />
      </Screen>
    );
  }
  const { object, labels, wings, museum } = data;
  const { label } = object;

  const listen = () => {
    if (!label) return;
    if (speaking) {
      void Speech.stop();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    Speech.speak(spokenLabel(label), {
      rate: museum.speechRate,
      ...(museum.speechVoice ? { voice: museum.speechVoice } : {}),
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const confirmDeaccession = async () => {
    const remove = await confirm({
      title: s.deaccessionTitle,
      body: s.deaccessionBody,
      action: s.deaccession,
      cancel: s.cancel,
      destructive: true,
    });
    if (remove) await deaccession(deps, object.id).then(() => router.back());
  };

  const destinations = [
    { id: null, name: strings.gallery.mainHall },
    ...wings.map((wing) => ({ id: wing.id, name: wing.name })),
  ].filter((wing) => wing.id !== object.wingId);

  return (
    <Screen>
      <Cords />
      <ZoomablePhoto
        uri={deps.images.uri(object.imagePath)}
        description={label?.title ?? strings.label.awaitingCataloguing}
        finish={label ? finishForVoice[label.voice] : undefined}
      />
      <Text variant="caption" color="inkSoft" style={styles.hint}>
        {s.zoomHint}
      </Text>

      <View style={styles.label}>
        {label ? (
          <LabelCard
            label={label}
            revised={label.revised}
            stamp={new Date(object.acquiredAt).toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          />
        ) : (
          <Text color="inkSoft">{statusMessage(object, true)}</Text>
        )}
      </View>

      {label ? (
        <View style={styles.actions}>
          <Button
            kind="text"
            label={`${speaking ? s.stopListening : s.listen} · ${s.stop(object.stopNo)}`}
            onPress={listen}
          />
          <Button
            kind="text"
            label={s.edit}
            onPress={() => router.push({ pathname: '/object/[id]/edit', params: { id } })}
          />
          <Button
            kind="text"
            label={s.relabel}
            onPress={() => router.push({ pathname: '/curators', params: { objectId: id } })}
          />
          <Button
            kind="text"
            label={s.loanOut}
            onPress={() => router.push({ pathname: '/object/[id]/loan', params: { id } })}
          />
        </View>
      ) : null}
      <View style={styles.actions}>
        {wings.length > 0 ? (
          <Button kind="text" label={s.moveTo} onPress={() => setMoving(!moving)} />
        ) : null}
      </View>
      {moving
        ? destinations.map((wing) => (
            <Choice
              key={wing.id ?? 'main-hall'}
              title={wing.name}
              selected={false}
              onPress={() => {
                setMoving(false);
                void moveToWing(deps, object.id, wing.id);
              }}
            />
          ))
        : null}

      <View style={[styles.section, { borderTopColor: colors.hairline }]}>
        <Text variant="maker" accessibilityRole="header">
          {s.provenance}
        </Text>
        <Text variant="tombstone">
          {s.accessionNo}: <Text variant="mono">{object.accessionNo}</Text>
        </Text>
        <Text variant="tombstone">
          {s.acquired}:{' '}
          {new Date(object.acquiredAt).toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </Text>
        {label ? (
          <Text variant="tombstone">
            {s.curator}: {CURATORS[label.voice].name}
          </Text>
        ) : null}
        {object.requestDate ? (
          <Text variant="tombstone" color="rope">
            {strings.label.acquiredByRequest}
          </Text>
        ) : null}
      </View>

      <View style={[styles.section, { borderTopColor: colors.hairline }]}>
        <Text variant="maker" accessibilityRole="header">
          {s.note}
        </Text>
        {draftNote !== null ? (
          <>
            <Field
              label={s.noteField}
              value={draftNote}
              onChangeText={setDraftNote}
              maxLength={NOTE_MAX}
              multiline
              numberOfLines={4}
              autoFocus
            />
            <View style={styles.actions}>
              <Button
                kind="text"
                label={s.noteSave}
                onPress={() => {
                  const saved = draftNote;
                  setDraftNote(null);
                  setNoteSaved(saved.trim() !== '' && saved.trim() !== object.note);
                  void setNote(deps, object.id, saved);
                }}
              />
              <Button kind="text" label={s.noteCancel} onPress={() => setDraftNote(null)} />
            </View>
          </>
        ) : (
          <>
            <Text
              variant={object.note ? 'body' : 'tombstone'}
              color={object.note ? 'ink' : 'inkSoft'}
            >
              {object.note || s.noteEmpty}
            </Text>
            <Button
              kind="text"
              label={object.note ? s.noteEdit : s.noteWrite}
              onPress={() => {
                setNoteSaved(false);
                setDraftNote(object.note);
              }}
            />
          </>
        )}
        {noteSaved && label ? (
          <>
            <Text variant="caption" color="inkSoft" accessibilityLiveRegion="polite">
              {s.noteRelabel}
            </Text>
            <Button
              kind="text"
              label={s.relabel}
              onPress={() => router.push({ pathname: '/curators', params: { objectId: id } })}
            />
          </>
        ) : null}
      </View>

      {labels.length > 1 ? (
        <View style={[styles.section, { borderTopColor: colors.hairline }]}>
          <Text variant="maker" accessibilityRole="header">
            {s.otherLabels}
          </Text>
          {labels.map((other) => (
            <Choice
              key={other.id}
              title={CURATORS[other.voice].name}
              detail={other.title}
              selected={other.id === object.displayedLabelId}
              onPress={() => void displayLabel(deps, object.id, other.id)}
            />
          ))}
        </View>
      ) : null}

      {label ? (
        <Button
          kind="text"
          label={s.report}
          onPress={() =>
            router.push({ pathname: '/object/[id]/report', params: { id, labelId: label.id } })
          }
        />
      ) : null}
      {/* Last, and apart from the everyday actions: it cannot be undone. */}
      <Button kind="text" label={s.deaccession} onPress={confirmDeaccession} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  zoom: { zIndex: 1 },
  frame: { alignSelf: 'center', width: `${FRAME_SHARE * 100}%`, maxWidth: FRAME_MAX },
  hint: { textAlign: 'center', marginTop: spacing.md },
  label: { marginTop: spacing.xl, marginRight: spacing.xxl },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.md },
  section: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
  },
});
