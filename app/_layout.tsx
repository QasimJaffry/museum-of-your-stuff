import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { MuseumProvider, museumChanged, useMuseumData } from '@/features/museum';
import { useRecordKeeping } from '@/features/record/useRecordKeeping';
import { useQueueTriggers } from '@/features/useQueueTriggers';
import { getMuseum } from '@/services/museum';
import { createPhoneDeps } from '@/services/phone';
import type { MuseumDeps } from '@/services/ports';
import { DialogProvider, ThemeProvider, useTheme } from '@/ui';
import { bundledFonts } from '@/ui/fonts';
import { useReduceMotion } from '@/ui/useReduceMotion';

export { ErrorRoom as ErrorBoundary } from '@/features/ErrorRoom';

void SplashScreen.preventAutoHideAsync();

/** The wall chosen in Museum Office, or the phone's setting. Also starts the queue triggers and keeps the widget and notices current. */
function Building({ deps }: { deps: MuseumDeps }) {
  const museum = useMuseumData(getMuseum);
  useQueueTriggers(deps);
  useRecordKeeping(deps);
  return (
    <ThemeProvider {...(museum?.wall ? { wall: museum.wall } : {})}>
      <DialogProvider>
        <Rooms />
      </DialogProvider>
    </ThemeProvider>
  );
}

function Rooms() {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  return (
    <>
      {/* The gallery wall is dark by day and by night. */}
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.wall },
          // A horizontal slide, as if walking along a wall; a fade when the
          // visitor has asked the system to reduce motion.
          animation: reduceMotion ? 'fade' : 'slide_from_right',
        }}
      />
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts(bundledFonts);
  const [deps, setDeps] = useState<MuseumDeps | null>(null);
  const [, setOpenError] = useState();

  useEffect(() => {
    createPhoneDeps(museumChanged).then(setDeps, (failure: unknown) =>
      // Rethrown during render, so the error boundary shows it instead of a stuck splash.
      setOpenError(() => {
        throw failure;
      }),
    );
  }, []);

  const ready = (loaded || error) && deps;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // If the bundled fonts fail to load, the museum opens in the system typeface.
  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <MuseumProvider deps={deps}>
          <Building deps={deps} />
        </MuseumProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
