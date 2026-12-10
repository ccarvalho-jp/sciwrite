import { NextResponse } from 'next/server';

import { revertToVersion } from '@/server/services/versions';
import { assertSameOrigin, handleApi, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string; vid: string }> };

export async function POST(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id, vid } = await context.params;

    const result = await revertToVersion(user.id, id, vid);
    return NextResponse.json(result);
  });
}