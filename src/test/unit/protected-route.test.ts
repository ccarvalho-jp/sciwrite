import { describe, expect, it, vi } from 'vitest';

import { loginSchema, normalizeEmail, registerSchema } from '@/lib/validation/auth';

describe('validação de autenticação', () => {
  it('normaliza e-mail removendo espaços e caixa', () => {
    expect(normalizeEmail('  Ana.Silva@Example.COM ')).toBe('ana.silva@example.com');
  });

  it('aceita registro válido e normaliza o e-mail', () => {
    const parsed = registerSchema.parse({
      name: 'Ana',
      email: '  ANA@Example.com ',
      password: 'senha-segura-1',
    });
    expect(parsed.email).toBe('ana@example.com');
  });

  it('rejeita senha curta, nome vazio e e-mail inválido', () => {
    expect(registerSchema.safeParse({ name: 'Ana', email: 'a@b.com', password: '123' }).success).toBe(
      false,
    );
    expect(registerSchema.safeParse({ name: '  ', email: 'a@b.com', password: 'senha-segura-1' }).success).toBe(
      false,
    );
    expect(registerSchema.safeParse({ name: 'Ana', email: 'invalido', password: 'senha-segura-1' }).success).toBe(
      false,
    );
  });

  it('rejeita senha acima de 72 bytes mesmo com menos de 72 caracteres', () => {
    const password = 'á'.repeat(40);
    expect(password.length).toBeLessThan(72);
    expect(new TextEncoder().encode(password).length).toBeGreaterThan(72);
    expect(registerSchema.safeParse({ name: 'Ana', email: 'a@b.com', password }).success).toBe(false);
  });

  it('login aceita qualquer senha não vazia e não valida regra de força', () => {
    const parsed = loginSchema.parse({ email: ' A@B.com ', password: 'x' });
    expect(parsed).toEqual({ email: 'a@b.com', password: 'x' });
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false);
  });
});

describe('rota protegida /api/me', () => {
  it('retorna 401 sem sessão e 200 com sessão', async () => {
    vi.resetModules();
    vi.doMock('@/lib/auth/session', () => ({ getSessionUser: vi.fn() }));

    const { GET } = await import('@/app/api/me/route');
    const { getSessionUser } = await import('@/lib/auth/session');
    const mocked = vi.mocked(getSessionUser);

    mocked.mockResolvedValueOnce(null);
    const unauthorized = await GET();
    expect(unauthorized.status).toBe(401);

    mocked.mockResolvedValueOnce({ id: 'u1', name: 'Ana', email: 'ana@example.com' });
    const authorized = await GET();
    expect(authorized.status).toBe(200);
    expect(await authorized.json()).toEqual({
      user: { id: 'u1', name: 'Ana', email: 'ana@example.com' },
    });

    vi.doUnmock('@/lib/auth/session');
  });
});
