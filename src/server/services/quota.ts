import 'server-only';

import { randomUUID } from 'node:crypto';

import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

export const AI_DAILY_LIMIT = 20;
const DEFAULT_RESERVE_TTL_MS = 75_000;

export type QuotaState = {
  used: number;
  limit: number;
  remaining: number;
  resetsAt: Date;
  inProgress: boolean;
};

type UsageRow = {
  used: number;
  reserved: number;
  reservedUntil: Date | null;
};

const TIME_ZONE = 'America/Fortaleza';
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function usageDateFor(now: Date): string {
  return formatter.format(now);
}

export function resetsAtFor(now: Date): Date {
  const [year, month, day] = usageDateFor(now).split('-').map(Number);
  // America/Fortaleza não observa horário de verão: UTC-3 o ano inteiro.
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + 1, 3, 0, 0));
}

export function reserveTtlMs(env: Record<string, string | undefined> = process.env): number {
  const timeout = Number.parseInt(env.OLLAMA_TIMEOUT_MS ?? '', 10);
  const base = Number.isInteger(timeout) && timeout > 0 ? timeout : 60_000;
  return base + 15_000;
}

export async function reserveQuota(
  userId: string,
  ttlMs = reserveTtlMs(),
  now = new Date(),
): Promise<{ usageDate: string }> {
  const usageDate = usageDateFor(now);

  const rows = await prisma.$queryRaw<UsageRow[]>`
    INSERT INTO "AiUsage"
      ("id", "userId", "usageDate", "used", "reserved", "reservedUntil", "createdAt", "updatedAt")
    VALUES (
      ${randomUUID()},
      ${userId},
      ${usageDate}::date,
      0,
      1,
      now() + (${ttlMs}::text || ' milliseconds')::interval,
      now(),
      now()
    )
    ON CONFLICT ("userId", "usageDate") DO UPDATE
    SET
      "reserved" = 1,
      "reservedUntil" = now() + (${ttlMs}::text || ' milliseconds')::interval,
      "updatedAt" = now()
    WHERE
      "AiUsage"."used" < ${AI_DAILY_LIMIT}
      AND ("AiUsage"."reserved" = 0 OR "AiUsage"."reservedUntil" < now())
    RETURNING "used", "reserved", "reservedUntil"
  `;

  if (rows.length > 0) {
    return { usageDate };
  }

  const [current] = await prisma.$queryRaw<UsageRow[]>`
    SELECT "used", "reserved", "reservedUntil"
    FROM "AiUsage"
    WHERE "userId" = ${userId} AND "usageDate" = ${usageDate}::date
  `;

  if (current && current.used >= AI_DAILY_LIMIT) {
    throw new AppError(
      'AI_DAILY_LIMIT_REACHED',
      'Limite diário de sugestões atingido.',
      429,
      {
        used: current.used,
        limit: AI_DAILY_LIMIT,
        resetsAt: resetsAtFor(now).toISOString(),
      },
    );
  }

  throw new AppError(
    'AI_IN_PROGRESS',
    'Já existe uma geração de IA em andamento.',
    429,
  );
}

export async function commitQuota(userId: string, usageDate: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE "AiUsage"
    SET "used" = "used" + 1, "reserved" = 0, "reservedUntil" = NULL, "updatedAt" = now()
    WHERE "userId" = ${userId} AND "usageDate" = ${usageDate}::date
  `;
}

export async function releaseQuota(userId: string, usageDate: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE "AiUsage"
    SET "reserved" = 0, "reservedUntil" = NULL, "updatedAt" = now()
    WHERE "userId" = ${userId} AND "usageDate" = ${usageDate}::date
  `;
}

export async function getQuota(userId: string, now = new Date()): Promise<QuotaState> {
  const usageDate = usageDateFor(now);
  const [row] = await prisma.$queryRaw<UsageRow[]>`
    SELECT "used", "reserved", "reservedUntil"
    FROM "AiUsage"
    WHERE "userId" = ${userId} AND "usageDate" = ${usageDate}::date
  `;

  const used = row?.used ?? 0;
  const inProgress = Boolean(
    row && row.reserved > 0 && row.reservedUntil && row.reservedUntil > now,
  );

  return {
    used,
    limit: AI_DAILY_LIMIT,
    remaining: Math.max(0, AI_DAILY_LIMIT - used),
    resetsAt: resetsAtFor(now),
    inProgress,
  };
}