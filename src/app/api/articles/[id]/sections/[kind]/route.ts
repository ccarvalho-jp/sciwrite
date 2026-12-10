import { NextResponse } from 'next/server';

import { sectionKindSchema, sectionUpdateSchema } from '@/lib/validation/articles';
import { updateSection } from '@/server/services/sections';
import {
  assertSameOrigin,
  handleApi,
  readJson,
  requireUser,
  validationError,
} from '@/server/http';

type RouteContext = { params: Promise<{ id: string; kind: string }> };

export async function PUT(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id, kind } = await context.params;

    const parsedKind = sectionKindSchema.safeParse(kind);
    if (!parsedKind.success) {
      throw validationError('Seção inválida.');
    }

    const parsedBody = sectionUpdateSchema.safeParse(await readJson(request));
    if (!parsedBody.success) {
      throw validationError(parsedBody.error.issues[0]?.message);
    }

    const result = await updateSection(user.id, id, parsedKind.data, parsedBody.data.content);
    return NextResponse.json(result);
  });
}