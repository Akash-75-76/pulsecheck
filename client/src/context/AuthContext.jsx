import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getMe } from "../api/auth.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(null);

  // After a page reload only the token is left, so ask who it belongs to.
  useEffect(() => {
    if (!token || user) return undefined;
    let ignore = false;
    getMe().then(
      (me) => !ignore && setUser(me),
      () => {} // an expired token already sends people to the login page
    );
    return () => {
      ignore = true;
    };
  }, [token, user]);

  const startSession = useCallback((session) => {
    localStorage.setItem("token", session.token);
    setToken(session.token);
    setUser(session.user);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, startSession, logout, isAuthenticated: Boolean(token) }),
    [user, token, startSession, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside an AuthProvider");
  return ctx;
}
