import { createContext, useContext, useState, useCallback } from 'react';
import { api } from './client.js';

const AuthContext = createContext(null);

function loadStoredAdmin() {
  const raw = localStorage.getItem('mc_admin');
  return raw ? JSON.parse(raw) : null;
}

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(loadStoredAdmin);

  const login = useCallback(async (email, password) => {
    const { token, admin: loggedInAdmin } = await api.login(email, password);
    localStorage.setItem('mc_token', token);
    localStorage.setItem('mc_admin', JSON.stringify(loggedInAdmin));
    setAdmin(loggedInAdmin);
    return loggedInAdmin;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('mc_token');
    localStorage.removeItem('mc_admin');
    setAdmin(null);
  }, []);

  return (
    <AuthContext.Provider value={{ admin, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
