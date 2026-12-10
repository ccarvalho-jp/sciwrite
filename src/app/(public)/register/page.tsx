import Link from 'next/link';
import { RegisterForm } from '@/components/auth/register-form';

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-12 text-stone-950">
      <section aria-labelledby="register-title" className="w-full max-w-md rounded-lg border border-stone-200 bg-white p-6 sm:p-8">
        <Link href="/" className="inline-flex min-h-11 items-center rounded text-sm font-medium text-teal-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-900">SciWrite</Link>
        <h1 id="register-title" className="mt-6 text-3xl font-semibold tracking-tight">Criar conta</h1>
        <p className="mt-2 text-base leading-6 text-stone-600">Preencha seus dados para começar.</p>
        <RegisterForm />
        <p className="mt-6 text-center text-sm text-stone-700">Já tem uma conta?{' '}<Link href="/login" className="inline-flex min-h-11 items-center font-medium text-teal-900 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-900">Entrar</Link></p>
      </section>
    </main>
  );
}
