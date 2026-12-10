'use client';

import { useState } from 'react';

function filenameFromHeader(header: string | null, fallback: string) {
  if (!header) return fallback;
  const encoded = header.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encoded) { try { return decodeURIComponent(encoded); } catch { return fallback; } }
  const plain = header.match(/filename="?([^";]+)"?/i)?.[1];
  return plain || fallback;
}

export function ExportPdfButton({ articleId, articleTitle, enabled }: { articleId: string; articleTitle: string; enabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function download() {
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/articles/${articleId}/export/pdf`);
      const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error?.code === 'ARTICLE_NOT_COMPLETE' ? 'O artigo precisa estar concluído antes de exportar.' : data?.error?.message ?? 'Não foi possível gerar o PDF. Tente novamente.');
      }
      if (contentType !== 'application/pdf') throw new Error('A resposta não contém um arquivo PDF válido. Tente novamente.');
      const blob = await response.blob();
      const slug = articleTitle.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'artigo';
      const filename = filenameFromHeader(response.headers.get('content-disposition'), `${slug}.pdf`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.style.display = 'none'; document.body.append(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível gerar o PDF. Tente novamente.'); }
    finally { setBusy(false); }
  }
  return <div><button type="button" onClick={download} disabled={!enabled || busy} className="min-h-11 rounded-md border border-stone-400 px-4 font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-60">{busy ? 'Gerando PDF…' : 'Exportar PDF'}</button>{error && <p className="mt-2 text-sm text-red-900" role="alert" aria-live="assertive">{error}</p>}</div>;
}
