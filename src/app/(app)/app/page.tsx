import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/auth/session';
import { listArticles } from '@/server/services/articles';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'America/Fortaleza' });

export default async function ArticlesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const articles = await listArticles(user.id);

  return (
    <main className="px-4 py-8 text-stone-950 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-300 pb-6">
          <div><h1 className="text-3xl font-semibold tracking-tight">Seus artigos</h1><p className="mt-2 text-stone-600">Acompanhe seus rascunhos e textos concluídos</p></div>
          <Link href="/app/articles/new" className="inline-flex min-h-11 items-center justify-center rounded-md bg-teal-800 px-5 font-medium text-white hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800">Novo artigo</Link>
        </header>
        {articles.length === 0 ? (
          <section aria-labelledby="empty-title" className="mt-10 border-l-2 border-teal-800 py-2 pl-5">
            <h2 id="empty-title" className="text-lg font-medium">Nenhum artigo ainda</h2>
            <p className="mt-2 max-w-xl leading-7 text-stone-600">Crie seu primeiro artigo para começar a organizar as seções e acompanhar a conclusão.</p>
            <Link href="/app/articles/new" className="mt-4 inline-flex min-h-11 items-center font-medium text-teal-900 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Criar artigo</Link>
          </section>
        ) : (
          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <caption className="sr-only">Artigos criados</caption>
              <thead><tr className="border-b border-stone-300 text-sm text-stone-600"><th scope="col" className="py-3 pr-4 font-medium">Título</th><th scope="col" className="px-4 py-3 font-medium">Tipo</th><th scope="col" className="px-4 py-3 font-medium">Status</th><th scope="col" className="px-4 py-3 text-right font-medium">Palavras</th><th scope="col" className="py-3 pl-4 text-right font-medium">Atualizado</th></tr></thead>
              <tbody>{articles.map((article) => <tr key={article.id} className="border-b border-stone-200 hover:bg-stone-50"><td className="py-4 pr-4"><Link href={`/app/articles/${article.id}`} className="font-medium text-stone-900 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-800">{article.title || 'Sem título'}</Link></td><td className="px-4 py-4 text-stone-700">{article.type === 'COMPLETE' ? 'Artigo completo' : 'Resumo expandido'}</td><td className="px-4 py-4 text-stone-700">{article.status === 'COMPLETED' ? 'Concluído' : 'Rascunho'}</td><td className="px-4 py-4 text-right tabular-nums text-stone-700">{article.words.toLocaleString('pt-BR')}</td><td className="py-4 pl-4 text-right text-stone-600">{dateFormat.format(article.updatedAt)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
