import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { authApi } from '@/api/auth';
import { useAuth } from './AuthContext';

export type ThemeName = 'sky' | 'indigo' | 'violet' | 'emerald' | 'rose' | 'amber' | 'teal';

export const THEMES: { name: ThemeName; label: string; hex: string; bgHex: string }[] = [
  { name: 'sky',     label: 'Sky',     hex: '#0ea5e9', bgHex: '#f0f9ff' },
  { name: 'indigo',  label: 'Indigo',  hex: '#3b5bdb', bgHex: '#eef2ff' },
  { name: 'violet',  label: 'Violet',  hex: '#7950f2', bgHex: '#f3f0ff' },
  { name: 'emerald', label: 'Emerald', hex: '#059669', bgHex: '#ecfdf5' },
  { name: 'rose',    label: 'Rose',    hex: '#e11d48', bgHex: '#fff1f2' },
  { name: 'amber',   label: 'Amber',   hex: '#d97706', bgHex: '#fffbeb' },
  { name: 'teal',    label: 'Teal',    hex: '#0d9488', bgHex: '#f0fdfa' },
];

const STORAGE_KEY = 'cv_ui_theme';

function applyTheme(theme: ThemeName) {
  document.documentElement.dataset.theme = theme;
}

interface ThemeContextType {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as ThemeName | null;
    return stored ?? 'sky';
  });

  const { user } = useAuth();

  // Apply from localStorage on first paint (avoids flash)
  useEffect(() => {
    applyTheme(theme);
  }, []);

  // Sync from backend profile once user loads
  useEffect(() => {
    if (user?.uiTheme) {
      const t = user.uiTheme as ThemeName;
      setThemeState(t);
      applyTheme(t);
      localStorage.setItem(STORAGE_KEY, t);
    }
  }, [user?.uiTheme]);

  const setTheme = useCallback((next: ThemeName) => {
    setThemeState(next);
    applyTheme(next);
    localStorage.setItem(STORAGE_KEY, next);
    // Persist to backend (fire-and-forget)
    authApi.updateUITheme(next).catch(() => {/* ignore */});
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
