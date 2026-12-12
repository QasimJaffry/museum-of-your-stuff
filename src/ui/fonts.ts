import { CourierPrime_400Regular } from '@expo-google-fonts/courier-prime/400Regular';
import { CourierPrime_700Bold } from '@expo-google-fonts/courier-prime/700Bold';
import { Jost_400Regular } from '@expo-google-fonts/jost/400Regular';
import { Jost_400Regular_Italic } from '@expo-google-fonts/jost/400Regular_Italic';
import { Jost_500Medium } from '@expo-google-fonts/jost/500Medium';
import { Jost_600SemiBold } from '@expo-google-fonts/jost/600SemiBold';
import { Jost_700Bold } from '@expo-google-fonts/jost/700Bold';

/**
 * Open-licence families, bundled with the app (no network fetch): Jost for everything,
 * Courier Prime for the registrar's numbers. Only the styles in use are imported.
 * Keys match `fontFamily` and `paperFamily` in tokens.ts.
 */
export const bundledFonts = {
  CourierPrime_400Regular,
  CourierPrime_700Bold,
  Jost_400Regular,
  Jost_400Regular_Italic,
  Jost_500Medium,
  Jost_600SemiBold,
  Jost_700Bold,
};
