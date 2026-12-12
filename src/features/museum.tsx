import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import type { MuseumDeps } from '@/services/ports';

/**
 * Hands the museum's services to screens, and re-reads the database whenever
 * a service reports a change (MuseumDeps.changed).
 */

let version = 0;
const listeners = new Set<() => void>();

/** Pass as MuseumDeps.changed. */
export function museumChanged(): void {
  version += 1;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Changes whenever the museum does. */
export function useMuseumVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

const DepsContext = createContext<MuseumDeps | null>(null);

export function MuseumProvider({ deps, children }: { deps: MuseumDeps; children: ReactNode }) {
  return <DepsContext.Provider value={deps}>{children}</DepsContext.Provider>;
}

export function useDeps(): MuseumDeps {
  const deps = useContext(DepsContext);
  if (!deps) throw new Error('useDeps is used outside MuseumProvider.');
  return deps;
}

/** Loads data and reloads it after every change. `load` must be stable (module level or memoised). */
export function useMuseumData<T>(load: (deps: MuseumDeps) => Promise<T>): T | undefined {
  const deps = useDeps();
  const current = useMuseumVersion();
  const [data, setData] = useState<T>();
  const [, setError] = useState();

  useEffect(() => {
    let live = true;
    load(deps).then(
      (loaded) => live && setData(loaded),
      // Rethrown during render, so the route's error boundary shows it.
      (error: unknown) =>
        setError(() => {
          throw error;
        }),
    );
    return () => {
      live = false;
    };
  }, [deps, load, current]);

  return data;
}
