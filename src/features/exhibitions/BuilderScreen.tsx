import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { templateExhibition } from '@/core/exhibition';
import { wordCount } from '@/core/label/checks';
import type { VoiceId } from '@/core/label/schema';
import { EXHIBITION_MAX_OBJECTS, EXHIBITION_MIN_OBJECTS } from '@/core/limits';
import { CURATORS, CURATOR_ORDER } from '@/core/voices';
import * as repo from '@/services/db/repo';
import { getMuseum, proposeExhibition, saveExhibition } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import {
  Button,
  cardRadius,
  feel,
  Field,
  palettes,
  Screen,
  screenMargin,
  spacing,
  Sticker,
  Text,
  useTheme,
} from '@/ui';

import { CuratorProfile } from '../curators/CuratorProfile';

import { useDeps, useMuseumData } from '../museum';

const load = async (d: MuseumDeps) => ({
  objects: (await repo.listObjects(d.db)).filter((object) => object.label),
  museum: await getMuseum(d),
});

/** Three steps: choose the objects, choose the curator, then review the panel. */
export function BuilderScreen() {
  const deps = useDeps();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  // Three stickers to a row: the collection is chosen by sight, not by title.
  const tile = Math.floor((width - screenMargin * 2 - GRID_GAP * 2) / 3);
  const data = useMuseumData(load);
  // The week's show arrives with its objects already chosen; they can still be changed.
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [chosen, setChosen] = useState<string[]>(() =>
    (ids ?? '').split(',').filter(Boolean).slice(0, EXHIBITION_MAX_OBJECTS),
  );
  const [voice, setVoice] = useState<VoiceId | null>(null);
  const [panel, setPanel] = useState<{ title: string; intro: string } | null>(null);
  const s = strings.exhibitions;
  if (!data) return null;
  const curator = voice ?? data.museum.defaultVoice;

  const toggle = (id: string) =>
    setChosen(
      chosen.includes(id)
        ? chosen.filter((c) => c !== id)
        : chosen.length < EXHIBITION_MAX_OBJECTS
          ? [...chosen, id]
          : chosen,
    );

  const propose = async () => {
    setStep(3);
    setPanel(null);
    try {
      const proposed = await proposeExhibition(deps, chosen, curator);
      setPanel({ title: proposed.title, intro: proposed.intro });
    } catch {
      // No line to the curators: the template panel stands in, and stays editable.
      const items = chosen.flatMap((id) => {
        const label = data.objects.find((o) => o.id === id)?.label;
        return label ? [{ title: label.title, wallText: label.wallText }] : [];
      });
      setPanel(templateExhibition(items));
    }
  };

  const mount = async () => {
    if (!panel) return;
    const id = await saveExhibition(deps, {
      title: panel.title.trim(),
      introText: panel.intro.trim(),
      voice: curator,
      objectIds: chosen,
    });
    router.replace({ pathname: '/exhibitions/[id]', params: { id } });
  };

  return (
    <Screen room="catalogue" title={s.new}>
      <Text variant="caption" color="inkSoft" style={styles.step}>
        {s.step(step)}
      </Text>

      {step === 1 ? (
        <>
          <Text variant="maker" accessibilityRole="header">
            {s.chooseObjects}
          </Text>
          <Text
            variant="caption"
            color="inkSoft"
            accessibilityLiveRegion="polite"
            style={styles.step}
          >
            {s.chosen(chosen.length)}
          </Text>
          {/* Above the grid, so a large collection does not push it out of reach. */}
          <View style={styles.next}>
            <Button
              label={s.next}
              disabled={chosen.length < EXHIBITION_MIN_OBJECTS}
              onPress={() => setStep(2)}
            />
          </View>
          <View style={styles.grid}>
            {data.objects.map((object) => {
              const picked = chosen.includes(object.id);
              return (
                <Pressable
                  key={object.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: picked }}
                  accessibilityLabel={object.label?.title ?? object.accessionNo}
                  onPress={() => {
                    feel.tick();
                    toggle(object.id);
                  }}
                  style={[
                    styles.tile,
                    { width: tile, backgroundColor: picked ? palettes.day.rope : colors.mat },
                  ]}
                >
                  <Sticker
                    sticker={deps.images.sticker(object.id)}
                    source={deps.images.uri(object.thumbPath)}
                    description={object.label?.title}
                    style={styles.thumb}
                  />
                  {/* Chosen is a filled tile and a numbered badge, never colour alone. */}
                  {picked ? (
                    <View style={[styles.badge, { backgroundColor: colors.paperInk }]}>
                      <Text variant="caption" style={{ color: palettes.day.rope }}>
                        {chosen.indexOf(object.id) + 1}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Text variant="maker" accessibilityRole="header" style={styles.step}>
            {s.chooseCurator}
          </Text>
          <View style={[styles.actions, styles.next]}>
            <Button label={s.next} onPress={() => void propose()} />
            <Button kind="text" label={s.back} onPress={() => setStep(1)} />
          </View>
          <View accessibilityRole="radiogroup" style={styles.curators}>
            {CURATOR_ORDER.map((id) => (
              <CuratorProfile
                key={id}
                curator={CURATORS[id]}
                selected={curator === id}
                action={curator === id ? strings.curators.current : strings.curators.appoint}
                onPress={() => setVoice(id)}
              />
            ))}
          </View>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <Text variant="maker" accessibilityRole="header" style={styles.step}>
            {s.review}
          </Text>
          {panel ? (
            <>
              <Field
                label={s.titleField}
                value={panel.title}
                onChangeText={(title) => setPanel({ ...panel, title })}
              />
              <Field
                label={s.introField}
                value={panel.intro}
                onChangeText={(intro) => setPanel({ ...panel, intro })}
                multiline
                hint={s.introWords(wordCount(panel.intro))}
              />
              <View style={styles.actions}>
                <Button
                  label={s.mount}
                  disabled={!panel.title.trim() || !panel.intro.trim()}
                  onPress={() => void mount()}
                />
                <Button kind="text" label={s.back} onPress={() => setStep(2)} />
              </View>
            </>
          ) : (
            <Text color="inkSoft" accessibilityLiveRegion="polite">
              {s.proposing}
            </Text>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const GRID_GAP = spacing.sm;

const styles = StyleSheet.create({
  step: { marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP, marginBottom: spacing.lg },
  tile: { borderRadius: cardRadius, padding: spacing.sm },
  thumb: { width: '100%' },
  badge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  curators: { gap: spacing.lg },
  next: { marginBottom: spacing.lg },
  actions: { marginTop: spacing.md, gap: spacing.sm },
});
