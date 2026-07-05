import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  setAuth: (user: User, token: string) => void;
  clearAuth: () => void;
  initializeAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isInitialized: false,

      setAuth: (user, accessToken) => {
        localStorage.setItem('accessToken', accessToken);
        set({ user, accessToken, isAuthenticated: true });
      },

      clearAuth: () => {
        localStorage.removeItem('accessToken');
        set({ user: null, accessToken: null, isAuthenticated: false });
      },

      initializeAuth: async () => {
        const { accessToken } = get();

        // Try with existing token first
        if (accessToken) {
          try {
            const res = await axios.get('/api/auth/me', {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            const { user } = res.data.data;
            set({ user, isAuthenticated: true, isInitialized: true });
            return;
          } catch (err: any) {
            if (err.response?.status !== 401) {
              // Non-auth error (network etc.) — keep logged in
              set({ isInitialized: true });
              return;
            }
            // Token expired, fall through to refresh
          }
        }

        // Attempt token refresh via cookie
        try {
          const refreshRes = await axios.post('/api/auth/refresh', {}, { withCredentials: true });
          const newToken = refreshRes.data.data.accessToken;
          localStorage.setItem('accessToken', newToken);

          const meRes = await axios.get('/api/auth/me', {
            headers: { Authorization: `Bearer ${newToken}` },
          });
          const { user } = meRes.data.data;
          set({ user, accessToken: newToken, isAuthenticated: true, isInitialized: true });
        } catch {
          // Both token and refresh failed — user needs to log in
          localStorage.removeItem('accessToken');
          set({ user: null, accessToken: null, isAuthenticated: false, isInitialized: true });
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
        // Don't persist isInitialized — always starts false
      }),
    }
  )
);

// Theme store
interface ThemeState {
  isDark: boolean;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      isDark: false,
      toggleTheme: () => {
        const next = !get().isDark;
        set({ isDark: next });
        if (next) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
      },
    }),
    { name: 'theme-storage' }
  )
);

// Initialize theme on load
const storedTheme = localStorage.getItem('theme-storage');
if (storedTheme) {
  try {
    const parsed = JSON.parse(storedTheme);
    if (parsed.state?.isDark) document.documentElement.classList.add('dark');
  } catch {}
}
