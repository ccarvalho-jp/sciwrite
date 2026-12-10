import { NextResponse } from 'next/server';

import { createReference, listReferences } from '@/server/services/references';
import {
  assertSameOrigin,
  handleApi,
  readJson,
  requireUser,
} from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    return NextResponse.json(await listReferences(user.id, id));
  });
}

export async function POST(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;

    const reference = await createReference(user.id, id, await readJson(request));
    return NextResponse.json({ reference }, { status: 201 });
  });
}