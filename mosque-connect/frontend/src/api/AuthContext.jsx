import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient.js';

const AuthContext = createContext(null);

function loadStoredAdmin() {
  const raw = localStorage.getItem('mc_admin');
  return raw ? JSON.parse(raw) : null;
}

function storeAdmin(admin) {
  if (admin) localStorage.setItem('mc_admin', JSON.stringify(admin));
  else localStorage.removeItem('mc_admin');
}

// Looks up the admin_profiles row for a signed-in Supabase Auth user — this
// is what distinguishes a mosque_admin/super_admin login from an ordinary
// visitor (visitors never sign in at all in v1, so any authenticated
// session here is expected to have a matching row).
async function loadAdminProfile(userId) {
  const { data, error } = await supabase
    .from('admin_profiles')
    .select('id, mosque_id, email, role')
    .eq('id', userId)
    .single();
  if (error || !data) return null;
  return { id: data.id, email: data.email, role: data.role, mosqueId: data.mosque_id };
}

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(loadStoredAdmin);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (cancelled) return;
      if (session?.user) {
        const profile = await loadAdminProfile(session.user.id);
        setAdmin(profile);
        storeAdmin(profile);
      } else {
        setAdmin(null);
        storeAdmin(null);
      }
      setReady(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        const profile = await loadAdminProfile(session.user.id);
        setAdmin(profile);
        storeAdmin(profile);
      } else {
        setAdmin(null);
        storeAdmin(null);
      }
    });

    return () => {
      cancelled = true;
      subscription?.subscription?.unsubscribe();
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);

    const profile = await loadAdminProfile(data.user.id);
    if (!profile) {
      await supabase.auth.signOut();
      throw new Error('This account is not set up as a mosque or super admin.');
    }

    setAdmin(profile);
    storeAdmin(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setAdmin(null);
    storeAdmin(null);
  }, []);

  return (
    <AuthContext.Provider value={{ admin, ready, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
