import { NextResponse } from 'next/server';

import { registerSchema } from '@/lib/validation/auth';
import { registerUser } from '@/server/services/auth';

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.' } },
      { status: 422 },
    );
  }

  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.' } },
      { status: 422 },
    );
  }

  const result = await registerUser(parsed.data);

  if (!result.ok) {
    return NextResponse.json(
      { error: { code: 'EMAIL_IN_USE', message: 'Este e-mail já está em uso.' } },
      { status: 409 },
    );
  }

  return NextResponse.json({ user: result.user }, { status: 201 });
}
