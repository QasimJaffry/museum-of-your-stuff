import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CURATORS } from '@/core/voices';
import {
  deaccessionEverything,
  getMuseum,
  importCollection,
  updateOffice,
} from '@/services/museum';
import { strings } from '@/strings';
import {
  Button,
  Choice,
  Field,
  Screen,
  spacing,
  Text,
  useConfirm,
  useTheme,
  type WallName,
} from '@/ui';

import { art } from '../art';
import { useDeps, useMuseumData } from '../museum';
import { Decor } from '../onboarding/pieces';
import { requestAnniversaryPermission } from '../record/anniversaries';
import { shareCollection } from './shareCollection';

const SPEEDS = { slow: 0.8, normal: 1, fast: 1.2 } as const;

/** A drawer of the office: a title, and its contents on a darker panel of the wall. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text variant="maker" accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={[styles.panel, { backgroundColor: colors.mat }]}>{children}</View>
    </View>
  );
}

export function OfficeScreen() {
  const deps = useDeps();
  const confirm = useConfirm();
  const museum = useMuseumData(getMuseum);
  const [name, setName] = useState<string | null>(null);
  const [voices, setVoices] = useState<Speech.Voice[]>([]);
  const [allVoices, setAllVoices] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const s = strings.office;

  useEffect(() => {
    void Speech.getAvailableVoicesAsync().then((all) =>
      setVoices(all.filter((voice) => voice.language.startsWith('en'))),
    );
  }, []);

  if (!museum) return null;

  const exportZip = async () => {
    setNotice(s.exporting);
    try {
      await shareCollection(deps);
      setNotice(null);
    } catch {
      setNotice(s.exportFailed);
    }
  };

  const importZip = async () => {
    const picked = await getDocumentAsync({ type: 'application/zip', copyToCacheDirectory: true });
    const asset = picked.canceled ? undefined : picked.assets[0];
    if (!asset) return;
    const replace = await confirm({
      title: s.importTitle,
      body: s.importBody,
      action: s.importConfirm,
      cancel: s.cancel,
      destructive: true,
    });
    if (!replace) return;
    try {
      const count = await importCollection(deps, await new File(asset.uri).bytes());
      setNotice(s.imported(count));
    } catch {
      // The archive is validated in full before anything is removed.
      setNotice(s.importFailed);
    }
  };

  const runSample = async (action: 'seed' | 'unseed') => {
    if (!__DEV__) return;
    setNotice(strings.dev.seeding);
    const { seedSamples, removeSamples } = await import('@/dev/seed');
    const count = await (action === 'seed' ? seedSamples(deps) : removeSamples(deps));
    setNotice(strings.dev.done(count));
  };

  /** Turning a notice on asks for permission first; turning it off never does. */
  const toggleNotice = async (kind: 'anniversaries' | 'requestNotices') => {
    if (museum[kind]) {
      await updateOffice(deps, { [kind]: false });
      return;
    }
    if (await requestAnniversaryPermission()) {
      await updateOffice(deps, { [kind]: true });
    } else {
      setNotice(s.anniversariesDenied);
    }
  };

  const walls: { value: WallName | null; title: string }[] = [
    { value: null, title: s.wallSystem },
    { value: 'day', title: s.wallDay },
    { value: 'night', title: s.wallNight },
  ];

  return (
    <Screen room="object">
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header" style={styles.headerTitle}>
          {s.heading}
        </Text>
        <Decor sticker={art.typewriter} width={120} style={styles.headerSticker} />
      </View>
      {notice ? (
        <Text color="inkSoft" accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      ) : null}

      <Field label={s.name} value={name ?? museum.name} onChangeText={setName} />
      {name !== null && name.trim() && name !== museum.name ? (
        <Button
          kind="text"
          label={s.save}
          onPress={() => void updateOffice(deps, { name }).then(() => setName(null))}
        />
      ) : null}

      <Section title={s.defaultCurator}>
        <Text>{CURATORS[museum.defaultVoice].name}</Text>
        <Button kind="paper" label={s.change} onPress={() => router.push('/curators')} />
      </Section>

      <Section title={s.noticesHeading}>
        <Choice
          role="checkbox"
          title={s.requestNotices}
          detail={s.requestNoticesHint}
          selected={museum.requestNotices}
          onPress={() => void toggleNotice('requestNotices')}
        />
        <Choice
          role="checkbox"
          title={s.anniversaries}
          detail={s.anniversariesHint}
          selected={museum.anniversaries}
          onPress={() => void toggleNotice('anniversaries')}
        />
      </Section>

      <Section title={s.collection}>
        <Button
          kind="text"
          label={strings.annualReport.open}
          onPress={() => router.push('/report')}
        />
        <Button
          kind="text"
          label={strings.gallery.nav.requests}
          onPress={() => router.push('/requests')}
        />
        <Button kind="paper" label={s.export} onPress={() => void exportZip()} />
        <Button kind="paper" label={s.import} onPress={() => void importZip()} />
        {confirming === null ? (
          <Button kind="paper" label={s.deaccessionAll} onPress={() => setConfirming('')} />
        ) : (
          <View style={styles.confirm}>
            <Text style={styles.caption}>{s.deaccessionAllBody(s.deaccessionWord)}</Text>
            <Field
              label={s.deaccessionAll}
              value={confirming}
              onChangeText={setConfirming}
              autoCapitalize="characters"
            />
            <Button
              label={s.deaccessionConfirm}
              disabled={confirming.trim() !== s.deaccessionWord}
              onPress={() => void deaccessionEverything(deps).then(() => setConfirming(null))}
            />
            <Button kind="paper" label={s.cancel} onPress={() => setConfirming(null)} />
          </View>
        )}
      </Section>

      <Section title={s.wall}>
        <View accessibilityRole="radiogroup">
          {walls.map((wall) => (
            <Choice
              key={wall.title}
              title={wall.title}
              selected={museum.wall === wall.value}
              onPress={() => void updateOffice(deps, { wall: wall.value })}
            />
          ))}
        </View>
      </Section>

      <Section title={s.audio}>
        <Text variant="caption" color="inkSoft" style={styles.caption}>
          {s.speed}
        </Text>
        <View style={styles.row} accessibilityRole="radiogroup">
          {(Object.keys(SPEEDS) as (keyof typeof SPEEDS)[]).map((key) => (
            <View key={key} style={styles.cell}>
              <Choice
                title={s.speeds[key]}
                selected={museum.speechRate === SPEEDS[key]}
                onPress={() => void updateOffice(deps, { speechRate: SPEEDS[key] })}
              />
            </View>
          ))}
        </View>
        <View accessibilityRole="radiogroup">
          <Choice
            title={s.voiceDefault}
            selected={!museum.speechVoice}
            onPress={() => void updateOffice(deps, { speechVoice: null })}
          />
          {/* The phone lists dozens of engine voices; only the chosen one shows until asked. */}
          {voices
            .map((voice, i, all) => ({
              voice,
              // Numbered within its accent, in the engine's order, so the number stays put.
              n: all.slice(0, i + 1).filter((v) => v.language === voice.language).length,
            }))
            .filter(({ voice }) => allVoices || voice.identifier === museum.speechVoice)
            .map(({ voice, n }) => (
              <Choice
                key={voice.identifier}
                title={s.voiceName(voice.language, n)}
                detail={
                  voice.identifier.includes('network') ? s.voiceNeedsConnection : s.voiceOffline
                }
                selected={museum.speechVoice === voice.identifier}
                onPress={() => void updateOffice(deps, { speechVoice: voice.identifier })}
              />
            ))}
        </View>
        {!allVoices && voices.length > 0 ? (
          <Button kind="paper" label={s.voiceOthers} onPress={() => setAllVoices(true)} />
        ) : null}
        <Button
          kind="text"
          label={strings.object.listen}
          onPress={() =>
            Speech.speak(s.sample, {
              rate: museum.speechRate,
              ...(museum.speechVoice ? { voice: museum.speechVoice } : {}),
            })
          }
        />
      </Section>

      <Section title={s.privacyHeading}>
        <Text variant="body">{s.privacy}</Text>
      </Section>

      {__DEV__ ? (
        <Section title={strings.dev.heading}>
          <Button kind="paper" label={strings.dev.seed} onPress={() => void runSample('seed')} />
          <Button
            kind="paper"
            label={strings.dev.unseed}
            onPress={() => void runSample('unseed')}
          />
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { marginBottom: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { flex: 1, marginBottom: spacing.xl },
  headerSticker: {
    marginRight: spacing.sm,
    marginTop: -spacing.md,
    transform: [{ rotate: '8deg' }],
  },
  section: { marginTop: spacing.xl },
  sectionTitle: { marginBottom: spacing.sm },
  panel: { borderRadius: 22, padding: spacing.lg },
  caption: { marginBottom: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
  confirm: { marginTop: spacing.md },
});
