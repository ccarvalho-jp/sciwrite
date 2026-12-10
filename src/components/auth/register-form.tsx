'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      if (response.status === 201) {
        router.push('/login?registered=1');
        return;
      }
      if (response.status === 409) setError('Este e-mail já está em uso.');
      else if (response.status === 422) setError('Confira os dados informados e tente novamente.');
      else setError('Não foi possível criar sua conta agora. Tente novamente.');
    } catch {
      setError('Não foi possível criar sua conta agora. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <label htmlFor="register-name" className="block text-sm font-medium text-stone-800">Nome</label>
        <input id="register-name" name="name" type="text" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} className="h-12 w-full rounded-md border border-stone-300 bg-white px-3 text-base text-stone-950 outline-none transition-colors focus-visible:border-teal-800 focus-visible:ring-2 focus-visible:ring-teal-800" />
      </div>
      <div className="space-y-2">
        <label htmlFor="register-email" className="block text-sm font-medium text-stone-800">E-mail</label>
        <input id="register-email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-md border border-stone-300 bg-white px-3 text-base text-stone-950 outline-none transition-colors focus-visible:border-teal-800 focus-visible:ring-2 focus-visible:ring-teal-800" />
      </div>
      <div className="space-y-2">
        <label htmlFor="register-password" className="block text-sm font-medium text-stone-800">Senha</label>
        <input id="register-password" name="password" type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-md border border-stone-300 bg-white px-3 text-base text-stone-950 outline-none transition-colors focus-visible:border-teal-800 focus-visible:ring-2 focus-visible:ring-teal-800" />
      </div>
      <p role="alert" aria-live="assertive" aria-atomic="true" className="min-h-5 text-sm text-red-800">{error}</p>
      <button type="submit" disabled={loading} className="min-h-12 w-full rounded-md bg-teal-900 px-4 py-3 text-base font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-900 disabled:cursor-wait disabled:opacity-60">
        {loading ? 'Criando conta…' : 'Criar conta'}
      </button>
    </form>
  );
}
