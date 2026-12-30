import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { palettes, rooms, type Palette, type RoomName, type WallName } from './tokens';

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

/** Repaints everything inside it in one room's colours. */
export function RoomTheme({ room, children }: { room?: RoomName; children: ReactNode }) {
  const outer = useContext(ThemeContext);
  const theme = useMemo<Theme>(
    () => (room ? { ...outer, colors: { ...outer.colors, ...rooms[room] } } : outer),
    [outer, room],
  );
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
