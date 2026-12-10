import { NextResponse } from 'next/server';

import { updateArticleSchema } from '@/lib/validation/articles';
import { deleteArticle, getArticle, updateArticle } from '@/server/services/articles';
import {
  assertSameOrigin,
  handleApi,
  readJson,
  requireUser,
  validationError,
} from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    return NextResponse.json(await getArticle(user.id, id));
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;

    const parsed = updateArticleSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw validationError(parsed.error.issues[0]?.message);
    }

    const detail = await updateArticle(user.id, id, parsed.data);
    return NextResponse.json({ article: detail.article });
  });
}

export async function DELETE(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;

    await deleteArticle(user.id, id);
    return new NextResponse(null, { status: 204 });
  });
}