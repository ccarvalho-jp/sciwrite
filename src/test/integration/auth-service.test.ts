import { compare } from 'bcryptjs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { registerUser, verifyCredentials } from '@/server/services/auth';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

describe('serviço de autenticação', () => {
  it('cria usuário com e-mail normalizado e senha com hash', async () => {
    const result = await registerUser({
      name: '  Ana Silva  ',
      email: '  Ana.Silva@Example.COM ',
      password: 'senha-segura-1',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.user.email).toBe('ana.silva@example.com');
    expect(result.user.name).toBe('Ana Silva');

    const stored = await testDb.user.findUniqueOrThrow({ where: { email: 'ana.silva@example.com' } });
    expect(stored.passwordHash).not.toBe('senha-segura-1');
    expect(await compare('senha-segura-1', stored.passwordHash)).toBe(true);
  });

  it('rejeita e-mail já cadastrado sem vazar a senha', async () => {
    await registerUser({ name: 'Ana', email: 'ana@example.com', password: 'senha-segura-1' });

    const result = await registerUser({
      name: 'Outra',
      email: 'ANA@example.com',
      password: 'outra-senha-2',
    });

    expect(result).toEqual({ ok: false, code: 'EMAIL_IN_USE' });
    expect(await testDb.user.count()).toBe(1);
  });

  it('autentica com e-mail em qualquer caixa e senha correta', async () => {
    await registerUser({ name: 'Ana', email: 'ana@example.com', password: 'senha-segura-1' });

    const user = await verifyCredentials('ANA@EXAMPLE.COM', 'senha-segura-1');
    expect(user?.email).toBe('ana@example.com');
  });

  it('retorna null para senha errada ou usuário inexistente', async () => {
    await registerUser({ name: 'Ana', email: 'ana@example.com', password: 'senha-segura-1' });

    expect(await verifyCredentials('ana@example.com', 'senha-errada')).toBeNull();
    expect(await verifyCredentials('naoexiste@example.com', 'senha-segura-1')).toBeNull();
  });
});
