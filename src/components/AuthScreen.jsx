import React, { useState } from 'react';
import { Scissors, Mail, Lock, ArrowRight, ShieldCheck, Loader2 } from 'lucide-react';
import { GridBackdrop, MagnetButton, SpotlightCard } from './ReactBitsUI';

export function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      localStorage.setItem('klipcut_auth_token', data.token);
      onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAdminLogin = async () => {
    setEmail('admin@klipcut.studio');
    setPassword('admin123');
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@klipcut.studio', password: 'admin123' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      localStorage.setItem('klipcut_auth_token', data.token);
      onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#050505] px-4 py-12 text-[#ececea]">
      <GridBackdrop />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#173FAD] text-white">
            <Scissors className="h-6 w-6 stroke-[1.75]" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#ececea]">
            KlipCut Studio
          </h1>
          <p className="mt-1.5 text-sm text-[#9a9a96]">
            {mode === 'login'
              ? 'Sign in with your email and password to open the studio'
              : 'Create your account to clip, caption, and schedule videos'}
          </p>
        </div>

        <SpotlightCard className="p-6">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[#050505] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-lg py-2 text-xs font-medium transition-colors ${
                mode === 'login' ? 'bg-[#173FAD] text-white' : 'text-[#9a9a96] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`rounded-lg py-2 text-xs font-medium transition-colors ${
                mode === 'signup' ? 'bg-[#173FAD] text-white' : 'text-[#9a9a96] hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#b4b4b0]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7e7e7a]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#050505] py-2.5 pl-9 pr-3 text-sm text-[#ececea] placeholder:text-[#666662] focus:border-[#4d7cff] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#b4b4b0]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7e7e7a]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#050505] py-2.5 pl-9 pr-3 text-sm text-[#ececea] placeholder:text-[#666662] focus:border-[#4d7cff] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <MagnetButton
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#173FAD] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1e4fd1] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </MagnetButton>
          </form>

          <div className="mt-5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={handleDemoAdminLogin}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#111114] py-2 text-xs font-medium text-[#b4b4b0] transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#4d7cff]" />
              Sign in as Admin (admin@klipcut.studio)
            </button>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
