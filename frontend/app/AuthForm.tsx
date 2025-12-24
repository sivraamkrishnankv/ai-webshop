import { useState } from 'react';
import { supabase } from './supabaseClient';

export function AuthForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { role }, emailRedirectTo: window.location.origin },
      });
      if (error) setError(error.message);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">{mode === 'signin' ? 'Sign in' : 'Create an account'}</h2>
      <form onSubmit={submit} className="space-y-3">
        <input
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          type="email"
          required
        />
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          required
        />
        {mode === 'signup' && (
          <select
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value as any)}
          >
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        )}
        <div className="flex gap-2">
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Loading...' : mode === 'signin' ? 'Sign In' : 'Sign Up'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          >
            Switch to {mode === 'signin' ? 'Sign Up' : 'Sign In'}
          </button>
        </div>
        {error && <div className="text-sm text-red-600">{error}</div>}
      </form>
    </div>
  );
}