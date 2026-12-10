import { NextResponse } from 'next/server';

import { aiPreviewSchema } from '@/lib/validation/ai';
import { previewSuggestion } from '@/server/services/suggestions';
import {
  assertSameOrigin,
  handleApi,
  readJson,
  requireUser,
  validationError,
} from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;

    const parsed = aiPreviewSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw validationError(parsed.error.issues[0]?.message);
    }

    const preview = await previewSuggestion(user.id, id, parsed.data);
    return NextResponse.json(preview, { status: 201 });
  });
}