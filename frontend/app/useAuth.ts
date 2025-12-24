import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { Session } from '@supabase/supabase-js';

type Role = 'admin' | 'user';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role>('user');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const sess = data.session;
      setSession(sess);
      setRole((sess?.user?.user_metadata?.role as Role) ?? 'user');
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sess) => {
      setSession(sess);
      setRole((sess?.user?.user_metadata?.role as Role) ?? 'user');
    });
    return () => sub?.subscription.unsubscribe();
  }, []);

  return { session, role, loading };
}