import type { RefObject } from 'react';

import type { SectionKind } from '@/lib/domain/sections';

export type AiAction = 'STRUCTURE' | 'IMPROVE' | 'GENERATE_ABSTRACT';

export function AiActionBar({ section, action, onActionChange, onOpen, disabled, buttonRef }: { section: SectionKind; action: AiAction; onActionChange: (action: AiAction) => void; onOpen: () => void; disabled: boolean; buttonRef: RefObject<HTMLButtonElement | null> }) {
  return <div className="mt-5 flex flex-col gap-3 rounded-md border border-stone-300 bg-stone-50 p-4 sm:flex-row sm:items-end">
    <div className="min-w-0 flex-1"><label htmlFor={`ai-action-${section}`} className="block text-sm font-medium text-stone-800">Ação</label><select id={`ai-action-${section}`} value={action} onChange={(event) => onActionChange(event.target.value as AiAction)} className="mt-1 min-h-11 w-full rounded-md border border-stone-400 bg-white px-3 text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"><option value="STRUCTURE">Organizar estrutura</option><option value="IMPROVE">Melhorar texto</option><option value="GENERATE_ABSTRACT">Gerar resumo</option></select></div>
    <button ref={buttonRef} type="button" onClick={onOpen} disabled={disabled} className="min-h-11 rounded-md bg-teal-800 px-4 font-medium text-white hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-60">Sugerir com IA</button>
  </div>;
}
