import { CameraView, useCameraPermissions, type FlashMode } from 'expo-camera';
import { Image } from 'expo-image';
import { launchImageLibraryAsync } from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NOTE_MAX } from '@/core/record';
import { acquire } from '@/services/museum';
import { processQueue } from '@/services/queue';
import { strings } from '@/strings';
import { Button, Field, palettes, Screen, spacing, Text, ThemeProvider } from '@/ui';

import { useDeps } from '../museum';

const MARK = 28;

/** The four corner marks of the viewfinder. */
function CornerMarks() {
  const corners = [
    { top: 0, left: 0, borderTopWidth: 2, borderLeftWidth: 2 },
    { top: 0, right: 0, borderTopWidth: 2, borderRightWidth: 2 },
    { bottom: 0, left: 0, borderBottomWidth: 2, borderLeftWidth: 2 },
    { bottom: 0, right: 0, borderBottomWidth: 2, borderRightWidth: 2 },
  ];
  return (
    <View pointerEvents="none" style={styles.marks} importantForAccessibility="no-hide-descendants">
      {corners.map((corner, i) => (
        <View key={i} style={[styles.mark, corner]} />
      ))}
    </View>
  );
}

export function AcquireScreen() {
  const deps = useDeps();
  const params = useLocalSearchParams<{
    forRequest?: string;
    wingId?: string;
    onboarding?: string;
  }>();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [flash, setFlash] = useState<FlashMode>('off');
  const [photo, setPhoto] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const { acquire: s } = strings;

  const shoot = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setBusy(true);
    try {
      const picture = await camera.current?.takePictureAsync({ quality: 1 });
      if (picture) setPhoto(picture.uri);
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = result.canceled ? undefined : result.assets[0];
    if (asset) setPhoto(asset.uri);
  };

  const use = async () => {
    if (!photo) return;
    setBusy(true);
    try {
      const object = await acquire(deps, photo, {
        forRequest: params.forRequest === '1',
        wingId: params.wingId || null,
        note,
      });
      void processQueue(deps);
      router.replace({
        pathname: '/cataloguing/[id]',
        params: { id: object.id, ...(params.onboarding === '1' ? { onboarding: '1' } : {}) },
      });
    } finally {
      setBusy(false);
    }
  };

  if (!permission) return null;

  if (!permission.granted) {
    return (
      <Screen title={s.permissionTitle}>
        <Text color="inkSoft">{s.permissionBody}</Text>
        <View style={styles.actions}>
          {permission.canAskAgain ? (
            <Button label={s.permissionAsk} onPress={() => void requestPermission()} />
          ) : (
            <Button label={s.permissionSettings} onPress={() => void Linking.openSettings()} />
          )}
          <Button kind="text" label={s.library} onPress={() => void pick()} />
          <Button kind="text" label={s.close} onPress={() => router.back()} />
        </View>
        {photo ? (
          <Preview
            uri={photo}
            note={note}
            onNote={setNote}
            busy={busy}
            onUse={use}
            onRetake={() => setPhoto(null)}
          />
        ) : null}
      </Screen>
    );
  }

  if (photo) {
    return (
      <ThemeProvider wall="night">
        <SafeAreaView style={styles.dark}>
          <Preview
            uri={photo}
            note={note}
            onNote={setNote}
            busy={busy}
            onUse={use}
            onRetake={() => setPhoto(null)}
          />
        </SafeAreaView>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider wall="night">
      <View style={styles.dark}>
        <CameraView ref={camera} style={StyleSheet.absoluteFill} flash={flash} facing="back" />
        <SafeAreaView style={styles.overlay}>
          <View style={styles.topRow}>
            <Button kind="text" label={s.close} onPress={() => router.back()} />
            <Button
              kind="text"
              label={flash === 'on' ? s.flashOn : s.flashOff}
              onPress={() => setFlash(flash === 'on' ? 'off' : 'on')}
            />
          </View>
          <View style={styles.finder}>
            <CornerMarks />
          </View>
          <View style={styles.bottomRow}>
            <View style={styles.side}>
              <Button kind="text" label={s.library} onPress={() => void pick()} />
            </View>
            <Pressable
              onPress={() => void shoot()}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={s.shutter}
              style={({ pressed }) => [styles.shutter, (pressed || busy) && styles.dimmed]}
            />
            <View style={styles.side} />
          </View>
        </SafeAreaView>
      </View>
    </ThemeProvider>
  );
}

function Preview({
  uri,
  note,
  onNote,
  busy,
  onUse,
  onRetake,
}: {
  uri: string;
  note: string;
  onNote: (note: string) => void;
  busy: boolean;
  onUse: () => Promise<void>;
  onRetake: () => void;
}) {
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.previewWrap}>
      <Image
        source={uri}
        contentFit="contain"
        style={styles.preview}
        accessibilityLabel={strings.acquire.preview}
      />
      <View style={styles.note}>
        <Field
          label={strings.acquire.note}
          hint={strings.acquire.noteHint}
          value={note}
          onChangeText={onNote}
          maxLength={NOTE_MAX}
          multiline
          numberOfLines={2}
        />
      </View>
      <View style={styles.bottomRow}>
        <Button kind="text" label={strings.acquire.retake} onPress={onRetake} />
        <Button label={strings.acquire.use} onPress={() => void onUse()} disabled={busy} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  // The camera room is always the night wall, so its controls keep their contrast.
  dark: { flex: 1, backgroundColor: palettes.night.wall },
  overlay: { flex: 1, justifyContent: 'space-between' },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  finder: { flex: 1, margin: spacing.xxl },
  marks: { ...StyleSheet.absoluteFill },
  mark: { position: 'absolute', width: MARK, height: MARK, borderColor: palettes.night.ink },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.xl,
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: palettes.night.ink,
    backgroundColor: palettes.night.mat,
  },
  dimmed: { opacity: 0.6 },
  // Equal sides keep the shutter centred whatever the library label's width.
  side: { flex: 1 },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
  previewWrap: { flex: 1, minHeight: 320 },
  note: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg },
  preview: { flex: 1 },
});
