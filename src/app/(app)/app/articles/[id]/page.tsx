import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { ArticleEditor } from '@/components/editor/article-editor';
import { getSessionUser } from '@/lib/auth/session';
import { isAppError } from '@/server/errors';
import { getArticle } from '@/server/services/articles';

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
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
  return <main className="px-4 py-6 text-stone-950 sm:px-8 sm:py-10"><div className="mx-auto max-w-6xl"><Link href="/app" className="inline-flex min-h-11 items-center text-sm text-stone-600 underline-offset-4 hover:text-stone-950 hover:underline focus-visible:outline focus-visible:outline-2">Voltar</Link><header className="mt-4 border-b border-stone-300 pb-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{detail.article.title || 'Artigo sem título'}</h1><p className="mt-2 text-sm text-stone-600">{detail.article.type === 'COMPLETE' ? 'Artigo completo' : 'Resumo expandido'}</p></div><Link href={`/app/articles/${id}/versions`} className="inline-flex min-h-11 items-center justify-center rounded-md border border-stone-400 px-4 text-sm font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800">Versões</Link></div></header><ArticleEditor articleId={id} articleTitle={detail.article.title || 'Artigo sem título'} articleType={detail.article.type} initialArticleStatus={detail.article.status} sections={detail.sections.map(({ id: sectionId, kind, content }) => ({ id: sectionId, kind, content }))} activeSuggestions={detail.activeSuggestions} references={detail.references.map(({ id: referenceId, type, author, year, title, publisher, url }) => ({ id: referenceId, type, author, year, title, publisher, url }))} completion={detail.completion} /></div></main>;
}
