import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../services/supabase';

interface AuthState {
  session: Session | null;
  /** True once the persisted session has been restored. */
  ready: boolean;
  loading: boolean;
  error: string | null;
  init: () => void;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, displayName: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

let subscription: { unsubscribe: () => void } | null = null;

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  ready: false,
  loading: false,
  error: null,

  init: () => {
    if (!supabase) {
      set({ ready: true });
      return;
    }
    if (subscription) return; // subscribe once per app run
    void supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session, ready: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      set({ session, ready: true });
    });
    subscription = data.subscription;
  },

  signIn: async (email, password) => {
    if (!supabase) {
      set({ error: 'Backend is not configured. Fill in .env (see apps/mobile/.env.example).' });
      return false;
    }
    set({ loading: true, error: null });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    set({ loading: false, error: error ? error.message : null });
    return !error;
  },

  signUp: async (email, password, displayName) => {
    if (!supabase) {
      set({ error: 'Backend is not configured. Fill in .env (see apps/mobile/.env.example).' });
      return false;
    }
    set({ loading: true, error: null });
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } }, // read by the handle_new_user trigger
    });
    set({ loading: false, error: error ? error.message : null });
    return !error;
  },

  signOut: async () => {
    if (supabase) await supabase.auth.signOut();
    set({ session: null });
  },
}));

export { isSupabaseConfigured };
