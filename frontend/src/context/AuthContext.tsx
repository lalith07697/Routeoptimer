import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { authApi } from "../api/requests";
import type { User } from "../types/domain";

type AuthContextValue = {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(localStorage.getItem("routeoptimer-token"));
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem("routeoptimer-user");
    return raw ? JSON.parse(raw) : null;
  });

  async function login(email: string, password: string) {
    const result = await authApi.login(email, password);
    localStorage.setItem("routeoptimer-token", result.token);
    localStorage.setItem("routeoptimer-user", JSON.stringify(result.user));
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }

  function logout() {
    localStorage.removeItem("routeoptimer-token");
    localStorage.removeItem("routeoptimer-user");
    setToken(null);
    setUser(null);
  }

  const value = useMemo(() => ({ user, token, login, logout }), [user, token]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
