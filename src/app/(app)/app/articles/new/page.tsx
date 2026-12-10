import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/auth/session';
import { NewArticleForm } from '@/components/articles/new-article-form';

export default async function NewArticlePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  return <main className="px-4 py-8 text-stone-950 sm:px-8 sm:py-12"><div className="mx-auto max-w-3xl"><Link href="/app" className="inline-flex min-h-11 items-center text-sm text-stone-600 underline-offset-4 hover:text-stone-950 hover:underline focus-visible:outline focus-visible:outline-2">Voltar aos artigos</Link><h1 className="mt-5 text-3xl font-semibold tracking-tight">Novo artigo</h1><p className="mt-2 text-stone-600">Escolha o formato e dê um título ao seu texto</p><NewArticleForm /></div></main>;
}
