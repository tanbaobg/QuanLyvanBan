import { useEffect, useState, useCallback } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { AuthUser, resolveEffectiveRole } from './types';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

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

    const initAuth = async () => {
      // Xử lý callback từ Google Login (tích hợp sẵn qua Edge Function google-auth)
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      const state = params.get('state');
      if (code && state === 'google_login') {
        try {
          const redirectUri = `${window.location.origin}/`;
          const { data, error } = await supabase.functions.invoke('google-auth', {
            body: { action: 'exchange_code', code, redirectUri },
          });
          if (error || data?.error) {
            throw new Error(data?.error || error?.message || 'Đăng nhập Google thất bại.');
          }
          const { error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: data.tokenHash,
            type: 'magiclink',
          });
          if (otpErr) throw otpErr;
        } catch (err) {
          if (mounted) setAuthError((err as Error).message);
        } finally {
          window.history.replaceState({}, '', '/');
        }
      }

      const { data: { session } } = await supabase.auth.getSession();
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
    };

    initAuth();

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

  const signInWithGoogle = async (forceConsent = false) => {
    if (!isSupabaseConfigured) return;
    const { data, error } = await supabase.functions.invoke('google-auth', {
      body: { action: 'get_client_id' },
    });
    if (error || data?.error || !data?.clientId) {
      throw new Error(
        data?.error ||
          error?.message ||
          'Chưa deploy Edge Function google-auth hoặc thiếu GOOGLE_CLIENT_ID.',
      );
    }

    const redirectUri = `${window.location.origin}/`;
    const params = new URLSearchParams({
      client_id: data.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile https://www.googleapis.com/auth/drive.file',
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: forceConsent ? 'consent select_account' : 'select_account',
      state: 'google_login',
    });
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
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
    authError,
    isAdmin: user?.role === 'admin' || user?.role === 'superadmin',
    isSuperadmin: user?.role === 'superadmin',
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
  };
}
