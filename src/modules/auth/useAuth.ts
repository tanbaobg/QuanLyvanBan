import { useEffect, useState, useCallback } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { AuthUser, resolveEffectiveRole } from './types';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string, email: string, fallbackName?: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('full_name, role, department_id')
      .eq('id', userId)
      .maybeSingle();

    setUser({
      id: userId,
      email: email.toLowerCase(),
      fullName: data?.full_name || fallbackName || email.split('@')[0],
      role: resolveEffectiveRole(email, data?.role),
      departmentId: data?.department_id ?? null,
    });
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user?.email) {
        await loadProfile(
          session.user.id,
          session.user.email,
          session.user.user_metadata?.full_name as string | undefined,
        );
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      if (session?.user?.email) {
        await loadProfile(
          session.user.id,
          session.user.email,
          session.user.user_metadata?.full_name as string | undefined,
        );
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured) return;
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
  };

  const signInWithEmail = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      throw new Error('Chưa cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.');
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUpWithEmail = async (email: string, password: string, fullName: string) => {
    if (!isSupabaseConfigured) {
      throw new Error('Chưa cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.');
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  return {
    user,
    loading,
    isAdmin: user?.role === 'admin' || user?.role === 'superadmin',
    isSuperadmin: user?.role === 'superadmin',
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
  };
}
