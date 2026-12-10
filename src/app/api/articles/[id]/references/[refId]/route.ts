import { NextResponse } from 'next/server';

import { referencePatchSchema } from '@/lib/validation/references';
import { deleteReference, updateReference } from '@/server/services/references';
import {
  assertSameOrigin,
  handleApi,
  readJson,
  requireUser,
  validationError,
} from '@/server/http';

type RouteContext = { params: Promise<{ id: string; refId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id, refId } = await context.params;

    const parsed = referencePatchSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw validationError(parsed.error.issues[0]?.message);
    }

    const reference = await updateReference(user.id, id, refId, parsed.data);
    return NextResponse.json({ reference });
  });
}

export async function DELETE(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id, refId } = await context.params;

    await deleteReference(user.id, id, refId);
    return new NextResponse(null, { status: 204 });
  });
}