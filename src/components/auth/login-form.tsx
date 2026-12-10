'use client';

import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await signIn('credentials', { email, password, redirect: false });
      if (result?.error) {
        setError('E-mail ou senha inválidos.');
        return;
      }
      router.push('/app');
      router.refresh();
    } catch {
      setError('Não foi possível entrar agora. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <label htmlFor="login-email" className="block text-sm font-medium text-stone-800">E-mail</label>
        <input id="login-email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-md border border-stone-300 bg-white px-3 text-base text-stone-950 outline-none transition-colors placeholder:text-stone-500 focus-visible:border-teal-800 focus-visible:ring-2 focus-visible:ring-teal-800" />
      </div>
      <div className="space-y-2">
        <label htmlFor="login-password" className="block text-sm font-medium text-stone-800">Senha</label>
        <input id="login-password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-md border border-stone-300 bg-white px-3 text-base text-stone-950 outline-none transition-colors placeholder:text-stone-500 focus-visible:border-teal-800 focus-visible:ring-2 focus-visible:ring-teal-800" />
      </div>
      <p role="alert" aria-live="assertive" aria-atomic="true" className="min-h-5 text-sm text-red-800">{error}</p>
      <button type="submit" disabled={loading} className="min-h-12 w-full rounded-md bg-teal-900 px-4 py-3 text-base font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-900 disabled:cursor-wait disabled:opacity-60">
        {loading ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  );
}
