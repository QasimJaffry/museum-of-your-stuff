import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider, useTheme } from '@/ui';
import { bundledFonts } from '@/ui/fonts';
import { useReduceMotion } from '@/ui/useReduceMotion';

void SplashScreen.preventAutoHideAsync();

function Rooms() {
  const { colors, wall } = useTheme();
  const reduceMotion = useReduceMotion();
  return (
    <>
      <StatusBar style={wall === 'night' ? 'light' : 'dark'} />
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

  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);

  // If the bundled fonts fail to load, the museum opens in the system typeface.
  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Rooms />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
