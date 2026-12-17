import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { preferencesRepo } from '@/database/repositories';
import { DEFAULT_PREFERENCES, type ThemeMode, type UserPreferences } from '@/types/models';

interface PreferencesContextValue {
  preferences: UserPreferences;
  ready: boolean;
  update: (patch: Partial<Omit<UserPreferences, 'id' | 'updatedAt'>>) => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function applyTheme(theme: ThemeMode): void {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0d0e11' : '#f6f6f8');
}

const initial: UserPreferences = {
  ...DEFAULT_PREFERENCES,
  updatedAt: new Date(0).toISOString(),
};

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences>(initial);
  const [ready, setReady] = useState(false);
  const saving = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let alive = true;
    preferencesRepo
      .get()
      .then((loaded) => {
        if (!alive) return;
        setPreferences(loaded);
        applyTheme(loaded.theme);
      })
      .catch(() => {
        // Storage may be unavailable — fall back to defaults silently.
        applyTheme(initial.theme);
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const update = useCallback(async (patch: Partial<Omit<UserPreferences, 'id' | 'updatedAt'>>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    if (patch.theme) applyTheme(patch.theme);
    // Serialise writes so rapid toggles cannot land out of order.
    saving.current = saving.current
      .then(() => preferencesRepo.save(patch))
      .then((saved) => {
        setPreferences((prev) => ({ ...prev, updatedAt: saved.updatedAt }));
      })
      .catch((error: unknown) => {
        console.warn('Could not persist preferences', error);
      });
    await saving.current;
  }, []);

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      void update({ theme });
    },
    [update],
  );

  const value = useMemo(
    () => ({ preferences, ready, update, setTheme }),
    [preferences, ready, update, setTheme],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside <PreferencesProvider>');
  return ctx;
}
