import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import {
  AI_DAILY_LIMIT,
  commitQuota,
  getQuota,
  releaseQuota,
  reserveQuota,
  resetsAtFor,
  usageDateFor,
} from '@/server/services/quota';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email = 'quota@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash' },
  });
}

describe('cota de IA', () => {
  it('permite 20 sucessos e bloqueia a 21ª', async () => {
    const user = await createUser();

    for (let index = 0; index < AI_DAILY_LIMIT; index += 1) {
      const { usageDate } = await reserveQuota(user.id);
      await commitQuota(user.id, usageDate);
    }

    await expect(reserveQuota(user.id)).rejects.toMatchObject({
      code: 'AI_DAILY_LIMIT_REACHED',
      status: 429,
    });

    const quota = await getQuota(user.id);
    expect(quota.used).toBe(20);
    expect(quota.remaining).toBe(0);
  });

  it('falha não incrementa used e libera a reserva', async () => {
    const user = await createUser();
    const { usageDate } = await reserveQuota(user.id);

    expect((await getQuota(user.id)).inProgress).toBe(true);
    await releaseQuota(user.id, usageDate);

    const quota = await getQuota(user.id);
    expect(quota.used).toBe(0);
    expect(quota.inProgress).toBe(false);
  });

  it('duas reservas simultâneas: uma passa e a outra recebe AI_IN_PROGRESS', async () => {
    const user = await createUser();
    const results = await Promise.allSettled([
      reserveQuota(user.id),
      reserveQuota(user.id),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({
      code: 'AI_IN_PROGRESS',
      status: 429,
    });
  });

  it('recupera reserva órfã após o TTL', async () => {
    const user = await createUser();
    await reserveQuota(user.id);

    await testDb.aiUsage.updateMany({
      where: { userId: user.id },
      data: { reservedUntil: new Date(Date.now() - 1_000) },
    });

    await expect(reserveQuota(user.id)).resolves.toHaveProperty('usageDate');
  });

  it('cria nova linha na virada do dia em America/Fortaleza', async () => {
    const user = await createUser();
    const beforeMidnight = new Date('2026-12-10T02:59:00.000Z');
    const afterMidnight = new Date('2026-12-10T03:01:00.000Z');

    expect(usageDateFor(beforeMidnight)).toBe('2026-12-09');
    expect(usageDateFor(afterMidnight)).toBe('2026-12-10');
    expect(resetsAtFor(afterMidnight).toISOString()).toBe('2026-12-11T03:00:00.000Z');

    const first = await reserveQuota(user.id, 75_000, beforeMidnight);
    await commitQuota(user.id, first.usageDate);
    const second = await reserveQuota(user.id, 75_000, afterMidnight);
    await commitQuota(user.id, second.usageDate);

    const rows = await testDb.aiUsage.findMany({
      where: { userId: user.id },
      orderBy: { usageDate: 'asc' },
    });

    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.used)).toEqual([1, 1]);
  });
});