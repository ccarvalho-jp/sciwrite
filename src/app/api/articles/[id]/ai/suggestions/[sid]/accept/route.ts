import { NextResponse } from 'next/server';

import { suggestionAcceptSchema } from '@/lib/validation/ai';
import { acceptSuggestion } from '@/server/services/suggestions';
import {
  assertSameOrigin,
  handleApi,
  readJson,
  requireUser,
  validationError,
} from '@/server/http';

type RouteContext = { params: Promise<{ id: string; sid: string }> };

export async function POST(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id, sid } = await context.params;

    const parsed = suggestionAcceptSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw validationError(parsed.error.issues[0]?.message);
    }

    const result = await acceptSuggestion(user.id, id, sid, parsed.data.editedText);
    return NextResponse.json({
      suggestion: result.suggestion,
      version: result.version,
    });
  });
}