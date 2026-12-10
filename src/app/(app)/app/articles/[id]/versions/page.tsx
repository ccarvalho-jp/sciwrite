import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { VersionsPanel } from '@/components/versions/versions-panel';
import { getSessionUser } from '@/lib/auth/session';
import { isAppError } from '@/server/errors';
import { getArticle } from '@/server/services/articles';

export default async function ArticleVersionsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const { id } = await params;
  let detail;
  try {
    detail = await getArticle(user.id, id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) notFound();
    throw error;
  }

  return <main className="px-4 py-6 text-stone-950 sm:px-8 sm:py-10"><div className="mx-auto max-w-6xl"><Link href={`/app/articles/${id}`} className="inline-flex min-h-11 items-center text-sm text-stone-600 underline-offset-4 hover:text-stone-950 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800">Voltar ao editor</Link><header className="mt-4 border-b border-stone-300 pb-5"><h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Versões de {detail.article.title || 'Artigo sem título'}</h1><p className="mt-2 text-sm text-stone-600">Consulte ou restaure uma versão salva do artigo.</p></header><div className="py-6"><VersionsPanel articleId={id} articleTitle={detail.article.title || 'Artigo sem título'} /></div></div></main>;
}
