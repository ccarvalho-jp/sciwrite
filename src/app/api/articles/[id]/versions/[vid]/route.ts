import { NextResponse } from 'next/server';

import { getVersion } from '@/server/services/versions';
import { handleApi, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string; vid: string }> };

export async function GET(_request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    const { id, vid } = await context.params;
    return NextResponse.json(await getVersion(user.id, id, vid));
  });
}