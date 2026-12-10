'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { countWords } from '@/lib/format/word-count';
import { SECTION_LABELS, type SectionKind } from '@/lib/domain/sections';
import { SectionNav } from './section-nav';
import { ReferencesPanel, type ArticleReference } from '@/components/references/references-panel';
import { AiActionBar, type AiAction } from '@/components/ai/ai-action-bar';
import { AiPreviewModal } from '@/components/ai/ai-preview-modal';
import { AiSuggestionPanel, type ActiveSuggestion } from '@/components/ai/ai-suggestion-panel';
import { QuotaBadge, type Quota } from '@/components/ai/quota-badge';
import { CompletionChecklist } from './completion-checklist';
import { CompleteButton } from './complete-button';
import { ExportPdfButton } from './export-pdf-button';

type Completion = { complete: boolean; issues: { code: string; section?: string; current: number; required: number }[]; totals: { words: number; references: number } };
type Section = { id: string; kind: SectionKind; content: string };

export function ArticleEditor({ articleId, articleTitle, articleType, initialArticleStatus, sections: initialSections, activeSuggestions, references, completion: initialCompletion }: { articleId: string; articleTitle: string; articleType: 'COMPLETE' | 'EXPANDED'; initialArticleStatus: string; sections: Section[]; activeSuggestions: ActiveSuggestion[]; references: ArticleReference[]; completion: Completion }) {
  const [sections, setSections] = useState(initialSections);
  const [completion, setCompletion] = useState(initialCompletion);
  const [active, setActive] = useState<SectionKind>('TITLE');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [suggestions, setSuggestions] = useState<ActiveSuggestion[]>(activeSuggestions.filter((item) => item.status === 'PENDING'));
  const [quota, setQuota] = useState<Quota | null>(null);
  const [action, setAction] = useState<AiAction>('IMPROVE');
  const [preview, setPreview] = useState<{ suggestionId: string; action: AiAction; sectionKind: string; model: string; payload: string; truncated: boolean } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [articleStatus, setArticleStatus] = useState(initialArticleStatus);
  const [completionError, setCompletionError] = useState('');
  const [completing, setCompleting] = useState(false);
  const aiTriggerRef = useRef<HTMLButtonElement>(null);
  const currentSection = sections.find((section) => section.kind === active);
  const current = currentSection?.content ?? '';
  const referencesTab = active === 'REFERENCES';
  const visibleSuggestion = suggestions.find((item) => item.sectionId === currentSection?.id);
  const destinationKind = action === 'GENERATE_ABSTRACT' ? 'ABSTRACT' : active;
  const destinationSection = sections.find((section) => section.kind === destinationKind);
  const sectionLabel = useMemo(() => SECTION_LABELS[destinationKind], [destinationKind]);

  useEffect(() => {
    fetch('/api/ai/usage').then(async (response) => { if (response.ok) setQuota(await response.json()); }).catch(() => undefined);
  }, []);

  async function refreshQuota() {
    try { const response = await fetch('/api/ai/usage'); if (response.ok) setQuota(await response.json()); } catch { /* quota display remains at its last known value */ }
  }

  async function openPreview() {
    setAiBusy(true); setAiError('');
    try {
      const response = await fetch(`/api/articles/${articleId}/ai/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...(action === 'GENERATE_ABSTRACT' ? {} : { sectionKind: active }) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.code === 'AI_SUGGESTION_PENDING' ? 'Já existe uma sugestão pendente para este artigo. Resolva-a antes de pedir outra.' : data?.error?.message ?? 'Não foi possível preparar a prévia.');
      setPreview(data); if (data.quota) setQuota(data.quota);
    } catch (error) { setAiError(error instanceof Error ? error.message : 'Não foi possível preparar a prévia.'); }
    finally { setAiBusy(false); }
  }

  async function closePreview() {
    if (!preview || aiBusy) return;
    const id = preview.suggestionId; setPreview(null);
    requestAnimationFrame(() => aiTriggerRef.current?.focus());
    try { await fetch(`/api/articles/${articleId}/ai/suggestions/${id}/reject`, { method: 'POST' }); } finally { void refreshQuota(); }
  }

  async function generate() {
    if (!preview) return;
    setAiBusy(true); setAiError('');
    try {
      const response = await fetch(`/api/articles/${articleId}/ai/suggestions/${preview.suggestionId}/generate`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) {
        const code = data?.error?.code;
        const message = code === 'AI_DAILY_LIMIT_REACHED' ? 'A cota diária de sugestões foi atingida.' : code === 'AI_IN_PROGRESS' ? 'Já há uma geração em andamento. Aguarde antes de tentar novamente.' : code === 'AI_TIMEOUT' ? 'A geração excedeu o tempo limite. Tente novamente.' : code === 'AI_UNAVAILABLE' ? 'O serviço de IA está indisponível no momento. Tente novamente mais tarde.' : code === 'PREVIEW_EXPIRED' ? 'Esta prévia expirou. Feche-a e solicite uma nova.' : data?.error?.message ?? 'Não foi possível gerar a sugestão.';
        throw new Error(message);
      }
      setSuggestions((currentSuggestions) => [...currentSuggestions.filter((item) => item.sectionId !== (destinationSection?.id ?? '')), data.suggestion]);
      setPreview(null);
      if (action === 'GENERATE_ABSTRACT') setActive('ABSTRACT');
      await refreshQuota();
    } catch (error) { setAiError(error instanceof Error ? error.message : 'Não foi possível gerar a sugestão.'); }
    finally { setAiBusy(false); }
  }

  async function resolveSuggestion(suggestion: ActiveSuggestion, editedText?: string, reject = false) {
    setAiBusy(true); setAiError('');
    try {
      const endpoint = `/api/articles/${articleId}/ai/suggestions/${suggestion.id}/${reject ? 'reject' : 'accept'}`;
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, ...(reject ? {} : { body: JSON.stringify(editedText === undefined ? {} : { editedText }) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message ?? 'Não foi possível atualizar a sugestão.');
      if (!reject) {
        const acceptedText = editedText ?? suggestion.outputText ?? '';
        setSections((currentSections) => currentSections.map((section) => section.id === suggestion.sectionId ? { ...section, content: acceptedText } : section));
        if (data.version?.completion) setCompletion(data.version.completion); else await refreshCompletion();
        setArticleStatus('DRAFT');
        setStatus('Sugestão aceita');
      }
      setSuggestions((items) => items.filter((item) => item.id !== suggestion.id));
    } catch (error) { setAiError(error instanceof Error ? error.message : 'Não foi possível atualizar a sugestão.'); }
    finally { setAiBusy(false); }
  }

  async function save() {
    setSaving(true); setStatus('Salvando…');
    try {
      const response = await fetch(`/api/articles/${articleId}/sections/${active}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: current }) });
      const result = await response.json();
      if (!response.ok) { setStatus(result?.error?.message ?? 'Não foi possível salvar. Tente novamente.'); return; }
      setCompletion(result.completion); setArticleStatus('DRAFT'); setStatus('Salvo');
    } catch { setStatus('Não foi possível salvar. Verifique sua conexão e tente novamente.'); }
    finally { setSaving(false); }
  }

  function updateContent(content: string) { setSections((currentSections) => currentSections.map((section) => section.kind === active ? { ...section, content } : section)); setStatus(''); }

  async function refreshCompletion() {
    const response = await fetch(`/api/articles/${articleId}/completion`);
    if (!response.ok) throw new Error('Não foi possível atualizar a conclusão.');
    setCompletion(await response.json());
  }

  async function completeArticle() {
    setCompleting(true); setCompletionError('');
    try {
      const response = await fetch(`/api/articles/${articleId}/complete`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 422 && data?.error?.code === 'ARTICLE_INCOMPLETE') {
          const issues = data.error.details?.issues as Completion['issues'] | undefined;
          const totals = data.error.details?.totals as Completion['totals'] | undefined;
          if (issues && totals) setCompletion({ complete: false, issues, totals });
          setCompletionError('O artigo ainda tem itens pendentes. Consulte o checklist e tente novamente.');
        } else setCompletionError(data?.error?.message ?? 'Não foi possível concluir o artigo. Tente novamente.');
        return;
      }
      setArticleStatus(data.article.status); setCompletion(data.completion); setCompletionError('');
    } catch { setCompletionError('Não foi possível concluir o artigo. Verifique sua conexão e tente novamente.'); }
    finally { setCompleting(false); }
  }

  return <>
    <SectionNav active={active} onSelect={(kind) => { setActive(kind); setStatus(''); }} />
    <div className="grid gap-8 py-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section aria-labelledby="section-heading"><h2 id="section-heading" className="text-xl font-medium">{SECTION_LABELS[active]}</h2>{referencesTab ? <div className="mt-5"><ReferencesPanel articleId={articleId} references={references} onChanged={refreshCompletion} /></div> : <><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><QuotaBadge quota={quota} /></div><AiActionBar section={active} action={action} onActionChange={setAction} onOpen={openPreview} buttonRef={aiTriggerRef} disabled={aiBusy || !!visibleSuggestion || (action === 'GENERATE_ABSTRACT' && !destinationSection)} />{aiError && <p role="alert" aria-live="assertive" className="mt-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">{aiError}</p>}{visibleSuggestion && <AiSuggestionPanel suggestion={visibleSuggestion} busy={aiBusy} onAccept={(text) => resolveSuggestion(visibleSuggestion, text)} onReject={() => resolveSuggestion(visibleSuggestion, undefined, true)} />}<label htmlFor="section-content" className="mt-5 block text-sm text-stone-600">Escreva o conteúdo desta seção</label><textarea id="section-content" value={current} onChange={(event) => updateContent(event.target.value)} rows={16} className="mt-2 block w-full resize-y rounded-md border border-stone-400 bg-white p-3 leading-7 text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800" /><p className="mt-2 text-right text-sm tabular-nums text-stone-600" aria-live="polite">{countWords(current).toLocaleString('pt-BR')} palavras</p><div className="mt-4 flex flex-wrap items-center gap-4"><button type="button" onClick={save} disabled={saving} className="inline-flex min-h-11 items-center rounded-md bg-teal-800 px-5 font-medium text-white hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70">{saving ? 'Salvando…' : 'Salvar'}</button><p role="status" aria-live="polite" aria-atomic="true" className={status.startsWith('Não foi') ? 'text-sm text-red-800' : 'text-sm text-stone-600'}>{status}</p></div></>}</section>
      <div className="space-y-5"><CompletionChecklist completion={completion} articleType={articleType} sectionCounts={Object.fromEntries(sections.map((section) => [section.kind, countWords(section.content)]))} /><div className="flex flex-col gap-3 border-t border-stone-300 pt-4"><p className="text-sm font-medium text-stone-800">Status: {articleStatus === 'COMPLETED' ? 'Concluído' : 'Rascunho'}</p><div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap"><CompleteButton disabled={articleStatus === 'COMPLETED'} busy={completing} onClick={completeArticle} /><ExportPdfButton articleId={articleId} articleTitle={articleTitle} enabled={articleStatus === 'COMPLETED' && completion.complete} /></div>{completionError && <p role="alert" aria-live="assertive" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">{completionError}</p>}</div></div>
    </div>
    {preview && <AiPreviewModal preview={preview} section={sectionLabel} quota={quota} busy={aiBusy} onCancel={closePreview} onConfirm={generate} />}
  </>;
}
