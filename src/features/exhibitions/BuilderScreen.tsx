import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { templateExhibition } from '@/core/exhibition';
import { wordCount } from '@/core/label/checks';
import type { VoiceId } from '@/core/label/schema';
import { EXHIBITION_MAX_OBJECTS, EXHIBITION_MIN_OBJECTS } from '@/core/limits';
import { CURATORS, CURATOR_ORDER } from '@/core/voices';
import * as repo from '@/services/db/repo';
import { getMuseum, proposeExhibition, saveExhibition } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { Button, Choice, Field, Screen, spacing, Text } from '@/ui';

import { useDeps, useMuseumData } from '../museum';

const load = async (d: MuseumDeps) => ({
  objects: (await repo.listObjects(d.db)).filter((object) => object.label),
  museum: await getMuseum(d),
});

/** Three steps: choose the objects, choose the curator, then review the panel. */
export function BuilderScreen() {
  const deps = useDeps();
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
    <Screen title={s.new}>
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
          {data.objects.map((object) => (
            <Choice
              key={object.id}
              role="checkbox"
              title={object.label?.title ?? object.accessionNo}
              detail={object.accessionNo}
              selected={chosen.includes(object.id)}
              onPress={() => toggle(object.id)}
            />
          ))}
          <Button
            label={s.next}
            disabled={chosen.length < EXHIBITION_MIN_OBJECTS}
            onPress={() => setStep(2)}
          />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Text variant="maker" accessibilityRole="header" style={styles.step}>
            {s.chooseCurator}
          </Text>
          <View accessibilityRole="radiogroup">
            {CURATOR_ORDER.map((id) => (
              <Choice
                key={id}
                title={CURATORS[id].name}
                detail={CURATORS[id].samples[0]}
                selected={curator === id}
                onPress={() => setVoice(id)}
              />
            ))}
          </View>
          <View style={styles.actions}>
            <Button label={s.next} onPress={() => void propose()} />
            <Button kind="text" label={s.back} onPress={() => setStep(1)} />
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

const styles = StyleSheet.create({
  step: { marginBottom: spacing.md },
  actions: { marginTop: spacing.md, gap: spacing.sm },
});
