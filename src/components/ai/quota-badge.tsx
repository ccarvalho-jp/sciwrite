export type Quota = { used: number; limit: number; remaining: number; resetsAt: string; inProgress: boolean };

export function QuotaBadge({ quota }: { quota: Quota | null }) {
  return <p className="text-sm tabular-nums text-stone-600" aria-live="polite">{quota ? `${quota.used} de ${quota.limit} sugestões hoje` : 'Cota de sugestões indisponível'}</p>;
}
