'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { SnapshotView, type VersionSnapshot } from './snapshot-view';

type Version = { id: string; versionNumber: number; source: 'INITIAL' | 'SUGGESTION_ACCEPT' | 'REVERT'; createdAt: string | Date };
type SnapshotResponse = { version: Version; snapshot: VersionSnapshot };
const sourceLabel: Record<Version['source'], string> = { INITIAL: 'Inicial', SUGGESTION_ACCEPT: 'Aceite de IA', REVERT: 'Reversão' };

function formatDate(value: string | Date) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Fortaleza' }).format(new Date(value));
}

async function responseError(response: Response, fallback: string) {
  const data = await response.json().catch(() => null);
  return data?.error?.message ?? fallback;
}

export function VersionsPanel({ articleId, articleTitle }: { articleId: string; articleTitle: string }) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingSnapshot, setLoadingSnapshot] = useState(false);
  const [reverting, setReverting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const loadVersions = useCallback(async (selectId?: string) => {
    setLoadingList(true); setError('');
    try {
      const response = await fetch(`/api/articles/${articleId}/versions`);
      if (!response.ok) throw new Error(await responseError(response, 'Não foi possível carregar as versões.'));
      const data = await response.json() as { versions: Version[] };
      setVersions(data.versions);
      const target = selectId ?? data.versions[0]?.id ?? '';
      const nextId = data.versions.some((version) => version.id === target) ? target : data.versions[0]?.id ?? '';
      setSelectedId(nextId);
      if (!nextId) setSnapshot(null);
      return nextId;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as versões.');
      return '';
    } finally { setLoadingList(false); }
  }, [articleId]);

  const loadSnapshot = useCallback(async (versionId: string) => {
    if (!versionId) return;
    setLoadingSnapshot(true); setError('');
    try {
      const response = await fetch(`/api/articles/${articleId}/versions/${versionId}`);
      if (!response.ok) throw new Error(await responseError(response, 'Não foi possível carregar esta versão.'));
      setSnapshot(await response.json() as SnapshotResponse);
    } catch (cause) {
      setSnapshot(null);
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar esta versão.');
    } finally { setLoadingSnapshot(false); }
  }, [articleId]);

  useEffect(() => { void Promise.resolve().then(() => loadVersions()); }, [loadVersions]);
  useEffect(() => { if (selectedId) void Promise.resolve().then(() => loadSnapshot(selectedId)); }, [selectedId, loadSnapshot]);

  async function revert() {
    if (!snapshot) return;
    setReverting(true); setError(''); setStatus('');
    try {
      const response = await fetch(`/api/articles/${articleId}/versions/${snapshot.version.id}/revert`, { method: 'POST' });
      if (!response.ok) throw new Error(await responseError(response, 'Não foi possível reverter para esta versão.'));
      const result = await response.json() as { version: Version };
      setConfirming(false);
      setStatus(`Reversão concluída. O artigo está em rascunho na versão ${result.version.versionNumber}.`);
      await loadVersions(result.version.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível reverter para esta versão.'); }
    finally { setReverting(false); }
  }

  return <div className="grid min-w-0 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
    <section aria-labelledby="versions-list-heading" className="min-w-0"><h2 id="versions-list-heading" className="text-lg font-medium">Histórico</h2>{loadingList && <p className="mt-3 text-sm text-stone-600" role="status">Carregando versões…</p>}{!loadingList && versions.length === 0 && !error && <p className="mt-3 text-sm text-stone-600">Ainda não há versões registradas para este artigo.</p>}<ol className="mt-3 space-y-2">{versions.map((version) => <li key={version.id}><button type="button" onClick={() => { setSelectedId(version.id); setConfirming(false); setStatus(''); }} aria-pressed={version.id === selectedId} className="min-h-14 w-full rounded-md border px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 aria-pressed:border-teal-800 aria-pressed:bg-teal-50"><span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1"><span className="font-medium text-stone-900">Versão {version.versionNumber}</span><span className="text-sm text-stone-700">{sourceLabel[version.source]}</span></span><time className="mt-1 block text-xs text-stone-600" dateTime={new Date(version.createdAt).toISOString()}>{formatDate(version.createdAt)}</time></button></li>)}</ol></section>
    <section aria-label="Conteúdo da versão" className="min-w-0 border-t border-stone-300 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
      {loadingSnapshot && <p className="text-sm text-stone-600" role="status">Carregando conteúdo da versão…</p>}
      {!loadingSnapshot && snapshot && <><div className="mb-5 flex flex-col gap-3 border-b border-stone-300 pb-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-stone-700">Versão {snapshot.version.versionNumber} · {sourceLabel[snapshot.version.source]}</p><button type="button" onClick={() => setConfirming(true)} disabled={reverting} className="min-h-11 rounded-md border border-stone-400 px-4 text-sm font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:opacity-60">Reverter para esta versão</button></div>{confirming && <div className="mb-5 border-2 border-amber-700 bg-amber-50 p-4" aria-labelledby="revert-confirm-title"><h3 id="revert-confirm-title" className="font-semibold text-stone-950">Confirmar reversão</h3><p className="mt-2 text-sm leading-6 text-stone-800">Esta ação substituirá o conteúdo atual pelo da versão selecionada. Edições não versionadas serão descartadas e o artigo voltará ao rascunho.</p><div className="mt-4 flex flex-col gap-2 sm:flex-row"><button type="button" onClick={revert} disabled={reverting} className="min-h-11 rounded-md bg-teal-800 px-4 font-medium text-white hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:opacity-60">{reverting ? 'Revertendo…' : 'Confirmar reversão'}</button><button type="button" onClick={() => setConfirming(false)} disabled={reverting} className="min-h-11 rounded-md border border-stone-400 px-4 font-medium text-stone-800 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800">Cancelar</button></div></div>}<SnapshotView snapshot={snapshot.snapshot} /></>}
      {status && <p className="mb-4 border-l-4 border-teal-700 bg-teal-50 p-3 text-sm text-teal-950" role="status" aria-live="polite">{status}</p>}
      {error && <p className="mb-4 border-l-4 border-red-700 bg-red-50 p-3 text-sm text-red-950" role="alert" aria-live="assertive">{error}</p>}
      <Link href={`/app/articles/${articleId}`} className="mt-6 inline-flex min-h-11 items-center rounded-md text-sm font-medium text-teal-900 underline underline-offset-4 hover:text-teal-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800">Voltar ao editor de {articleTitle}</Link>
    </section>
  </div>;
}
