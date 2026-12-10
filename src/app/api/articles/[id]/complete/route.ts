import { NextResponse } from 'next/server';

import { completeArticle } from '@/server/services/articles';
import { assertSameOrigin, handleApi, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;

    return NextResponse.json(await completeArticle(user.id, id));
  });
}