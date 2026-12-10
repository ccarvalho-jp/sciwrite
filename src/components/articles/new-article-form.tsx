'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

type ArticleType = 'COMPLETE' | 'EXPANDED';

export function NewArticleForm() {
  const router = useRouter();
  const [type, setType] = useState<ArticleType>('COMPLETE');
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/articles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, title: title.trim() }) });
      const result = await response.json();
      if (!response.ok) { setError(result?.error?.message ?? 'Não foi possível criar o artigo. Tente novamente.'); return; }
      router.push(`/app/articles/${result.article.id}`);
    } catch {
      setError('Não foi possível conectar. Verifique sua conexão e tente novamente.');
    } finally { setLoading(false); }
  }

  return <form onSubmit={submit} className="mt-8 space-y-7">
    <fieldset className="space-y-3"><legend className="mb-2 font-medium">Formato do artigo</legend>
      {([{ value: 'COMPLETE', label: 'Artigo completo' }, { value: 'EXPANDED', label: 'Resumo expandido' }] as const).map((option) => <label key={option.value} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-stone-300 px-4 hover:bg-stone-50 has-[:checked]:border-teal-800 has-[:checked]:bg-teal-50"><input type="radio" name="article-type" value={option.value} checked={type === option.value} onChange={() => setType(option.value)} className="size-4 accent-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" /><span className="font-medium">{option.label}</span></label>)}
    </fieldset>
    <div><label htmlFor="article-title" className="mb-2 block font-medium">Título</label><input id="article-title" name="title" required maxLength={300} value={title} onChange={(event) => setTitle(event.target.value)} aria-describedby="title-count" className="min-h-12 w-full rounded-md border border-stone-400 bg-white px-3 text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800" /><p id="title-count" className="mt-2 text-right text-sm text-stone-600">{title.length}/300</p></div>
    {error && <p role="alert" aria-live="assertive" className="text-sm text-red-800">{error}</p>}
    <button type="submit" disabled={loading} className="inline-flex min-h-11 items-center rounded-md bg-teal-800 px-5 font-medium text-white hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70">{loading ? 'Criando…' : 'Criar artigo'}</button>
  </form>;
}
