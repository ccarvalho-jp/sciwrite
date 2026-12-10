import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { POST } from '@/app/api/auth/register/route';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

function registerRequest(body: unknown): Request {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('POST /api/auth/register', () => {
  it('cria a conta e responde 201 sem expor o hash', async () => {
    const response = await POST(
      registerRequest({ name: 'Ana', email: 'ana@example.com', password: 'senha-segura-1' }),
    );

    expect(response.status).toBe(201);
    const payload = await response.json();
    expect(payload.user).toMatchObject({ name: 'Ana', email: 'ana@example.com' });
    expect(payload.user).not.toHaveProperty('passwordHash');
    expect(payload.user.id).toEqual(expect.any(String));
  });

  it('responde 409 quando o e-mail já existe', async () => {
    await POST(registerRequest({ name: 'Ana', email: 'ana@example.com', password: 'senha-segura-1' }));

    const response = await POST(
      registerRequest({ name: 'Ana', email: 'ANA@example.com', password: 'outra-senha-2' }),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: { code: 'EMAIL_IN_USE', message: 'Este e-mail já está em uso.' },
    });
  });

  it('responde 422 para corpo inválido sem criar usuário', async () => {
    const cases = [
      { name: 'Ana', email: 'ana@example.com', password: 'curta' },
      { name: '', email: 'ana@example.com', password: 'senha-segura-1' },
      { name: 'Ana', email: 'nao-e-email', password: 'senha-segura-1' },
    ];

    for (const body of cases) {
      const response = await POST(registerRequest(body));
      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({
        error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.' },
      });
    }

    const malformed = await POST(registerRequest('{'));
    expect(malformed.status).toBe(422);
    expect(await testDb.user.count()).toBe(0);
  });
});
