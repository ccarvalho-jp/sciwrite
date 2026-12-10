'use client';

import { useEffect, useRef } from 'react';
import type { AiAction } from './ai-action-bar';
import type { Quota } from './quota-badge';

const actionLabels: Record<AiAction, string> = { STRUCTURE: 'Organizar estrutura', IMPROVE: 'Melhorar texto', GENERATE_ABSTRACT: 'Gerar resumo' };

export function AiPreviewModal({ preview, section, quota, busy, onCancel, onConfirm }: { preview: { action: AiAction; sectionKind: string; model: string; payload: string; truncated: boolean }; section: string; quota: Quota | null; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const cancelRef = useRef(onCancel);
  useEffect(() => { cancelRef.current = onCancel; }, [onCancel]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = dialog.current;
    node?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) { event.preventDefault(); cancelRef.current(); }
      if (event.key === 'Tab' && node) {
        const items = Array.from(node.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])'));
        if (!items.length) return;
        const first = items[0]!, last = items[items.length - 1]!;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', keydown);
    return () => { document.removeEventListener('keydown', keydown); previous?.focus(); };
  }, [busy]);
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-3 sm:p-6" role="presentation">
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="ai-preview-title" tabIndex={-1} className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-lg border border-stone-300 bg-white shadow-xl">
      <header className="border-b border-stone-200 p-5"><h2 id="ai-preview-title" className="text-lg font-semibold">Revisar sugestão</h2><p className="mt-1 text-sm text-stone-600">{actionLabels[preview.action]} · {section}</p></header>
      <div className="space-y-4 overflow-y-auto p-5"><p className="text-sm text-stone-700">Modelo: <span className="font-medium">{preview.model}</span></p><p className="border-l-2 border-teal-700 pl-3 text-sm text-stone-700">O texto é processado localmente pelo Ollama e não é usado para treinamento.</p>{preview.truncated && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-950" role="status">O conteúdo enviado foi truncado para caber no limite de processamento.</p>}<div><h3 className="mb-2 text-sm font-medium text-stone-800">Conteúdo considerado</h3><pre tabIndex={0} aria-label="Conteúdo literal enviado à IA" className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md border border-stone-300 bg-stone-50 p-3 font-mono text-xs leading-5 text-stone-800">{preview.payload}</pre></div><p className="text-sm tabular-nums text-stone-600">{quota ? `${quota.remaining} sugestões restantes hoje` : 'Cota indisponível'}</p></div>
      <footer className="flex flex-col-reverse gap-2 border-t border-stone-200 p-4 sm:flex-row sm:justify-end"><button type="button" onClick={onCancel} disabled={busy} className="min-h-11 rounded-md border border-stone-400 px-4 font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-800 disabled:opacity-60">Cancelar</button><button type="button" onClick={onConfirm} disabled={busy || quota?.remaining === 0} className="min-h-11 rounded-md bg-teal-800 px-4 font-medium text-white hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-800 disabled:opacity-60">{busy ? 'Gerando…' : 'Confirmar e gerar'}</button></footer>
    </div>
  </div>;
}
