import 'server-only';

import { NextResponse } from 'next/server';

import { getSessionUser, type SessionUser } from '@/lib/auth/session';

import { AppError } from './errors';

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError('UNAUTHENTICATED', 'Não autenticado.', 401);
  }
  return user;
}

export function validationError(message = 'Dados inválidos.'): AppError {
  return new AppError('VALIDATION_ERROR', message, 422);
}

export function notFound(message = 'Artigo não encontrado.'): AppError {
  return new AppError('NOT_FOUND', message, 404);
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw validationError();
  }
}

export function assertSameOrigin(request: Request): void {
  const source = request.headers.get('origin') ?? request.headers.get('referer');
  if (!source) return;

  try {
    const requestUrl = new URL(request.url);
    const host = request.headers.get('host');
    const protocol =
      request.headers.get('x-forwarded-proto') ?? requestUrl.protocol.replace(':', '');
    const expectedOrigin = host ? `${protocol}://${host}` : requestUrl.origin;

    if (new URL(source).origin !== expectedOrigin) {
      throw new AppError('FORBIDDEN', 'Origem não permitida.', 403);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('FORBIDDEN', 'Origem não permitida.', 403);
  }
}

function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.status },
    );
  }

  console.error('Erro inesperado na API:', error);
  return NextResponse.json(
    { error: { code: 'INTERNAL_ERROR', message: 'Erro interno.' } },
    { status: 500 },
  );
}

export async function handleApi(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    return errorResponse(error);
  }
}