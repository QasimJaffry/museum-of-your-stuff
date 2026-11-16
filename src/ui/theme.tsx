import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { palettes, type Palette, type WallName } from './tokens';

export interface Theme {
  wall: WallName;
  colors: Palette;
}

const ThemeContext = createContext<Theme>({ wall: 'day', colors: palettes.day });

interface ThemeProviderProps {
  /** Overrides the system setting. Set from Museum Office once it exists. */
  wall?: WallName;
  children: ReactNode;
}

export function ThemeProvider({ wall, children }: ThemeProviderProps) {
  const system = useColorScheme();
  const resolved: WallName = wall ?? (system === 'dark' ? 'night' : 'day');
  const theme = useMemo<Theme>(() => ({ wall: resolved, colors: palettes[resolved] }), [resolved]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
