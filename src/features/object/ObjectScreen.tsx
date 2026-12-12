import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { CURATORS } from '@/core/voices';
import * as repo from '@/services/db/repo';
import type { StoredLabel } from '@/services/db/types';
import { NOTE_MAX } from '@/core/record';
import {
  deaccession,
  displayLabel,
  getMuseum,
  moveToWing,
  setNote,
  tryAgain,
} from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';
import { strings } from '@/strings';
import {
  Button,
  Choice,
  Field,
  LabelCard,
  Screen,
  spacing,
  Sticker,
  Text,
  useConfirm,
  useTheme,
} from '@/ui';

import { useDeps, useMuseumData } from '../museum';
import { loadObjectViews, statusMessage } from '../objectStatus';

/** Pinch to look closer; springs back on release. */
function ZoomableSticker({
  sticker,
  uri,
  description,
}: {
  sticker: string | null;
  uri: string;
  description: string;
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
        <Sticker sticker={sticker} source={uri} description={description} style={styles.sticker} />
      </Animated.View>
    </GestureDetector>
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
        object: object ?? { ...hung, waitingReason: null, stickerUri: null },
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
      <Screen room="object">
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
    <Screen room="object">
      <ZoomableSticker
        sticker={object.stickerUri}
        uri={deps.images.uri(object.imagePath)}
        description={label?.title ?? strings.label.awaitingCataloguing}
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
          <>
            <Text color="inkSoft">{statusMessage(object, true)}</Text>
            <View style={styles.actions}>
              {object.status === 'failed' ? (
                <Button
                  label={strings.cataloguing.tryAgain}
                  onPress={() => void tryAgain(deps, object.id).then(() => processQueue(deps))}
                />
              ) : null}
            </View>
          </>
        )}
      </View>

      {label ? (
        <>
          {/* Sharing is what most visitors come to the object for, so it leads. */}
          <View style={styles.primary}>
            <Button
              label={s.loanOut}
              onPress={() => router.push({ pathname: '/object/[id]/loan', params: { id } })}
            />
          </View>
          <View style={styles.actions}>
            <Button
              kind="text"
              label={`${speaking ? s.stopListening : s.listen}, ${s.stop(object.stopNo)}`}
              onPress={listen}
            />
            <Button
              kind="text"
              label={s.relabel}
              onPress={() => router.push({ pathname: '/curators', params: { objectId: id } })}
            />
            <Button
              kind="text"
              label={s.edit}
              onPress={() => router.push({ pathname: '/object/[id]/edit', params: { id } })}
            />
          </View>
        </>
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
          <Text variant="tombstone" color="ink">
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

      {/* Last, and apart from the everyday actions: deaccession cannot be undone. */}
      <View style={[styles.actions, styles.section, { borderTopColor: colors.hairline }]}>
        {label ? (
          <Button
            kind="text"
            label={s.report}
            onPress={() =>
              router.push({ pathname: '/object/[id]/report', params: { id, labelId: label.id } })
            }
          />
        ) : null}
        <Button kind="text" label={s.deaccession} onPress={confirmDeaccession} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  zoom: { zIndex: 1 },
  sticker: { alignSelf: 'center', width: '88%', maxWidth: 440, aspectRatio: 1 },
  hint: { textAlign: 'center', marginTop: spacing.sm },
  label: { marginTop: spacing.lg },
  primary: { marginTop: spacing.lg },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  section: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
  },
});
