import { NextResponse } from 'next/server';

import { getCompletion } from '@/server/services/articles';
import { handleApi, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    return NextResponse.json(await getCompletion(user.id, id));
  });
}