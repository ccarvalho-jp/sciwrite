import Link from 'next/link';
import { LoginForm } from '@/components/auth/login-form';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ registered?: string }> }) {
  const params = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-12 text-stone-950">
      <section aria-labelledby="login-title" className="w-full max-w-md rounded-lg border border-stone-200 bg-white p-6 sm:p-8">
        <Link href="/" className="inline-flex min-h-11 items-center rounded text-sm font-medium text-teal-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-900">SciWrite</Link>
        <h1 id="login-title" className="mt-6 text-3xl font-semibold tracking-tight">Entrar</h1>
        <p className="mt-2 text-base leading-6 text-stone-600">Acesse sua conta para continuar escrevendo.</p>
        {params.registered === '1' && <p role="status" aria-live="polite" className="mt-5 rounded-md border border-teal-800/30 bg-teal-50 px-4 py-3 text-sm text-teal-950">Conta criada. Entre com seu e-mail e senha.</p>}
        <LoginForm />
        <p className="mt-6 text-center text-sm text-stone-700">Ainda não tem uma conta?{' '}<Link href="/register" className="inline-flex min-h-11 items-center font-medium text-teal-900 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-900">Criar conta</Link></p>
      </section>
    </main>
  );
}
