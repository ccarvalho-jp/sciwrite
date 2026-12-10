import { NextResponse } from 'next/server';

import { listVersions } from '@/server/services/versions';
import { handleApi, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    return NextResponse.json({ versions: await listVersions(user.id, id) });
  });
}