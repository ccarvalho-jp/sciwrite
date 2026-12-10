import { NextResponse } from 'next/server';

import { generateSuggestion } from '@/server/services/suggestions';
import { assertSameOrigin, handleApi, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string; sid: string }> };

export async function POST(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id, sid } = await context.params;

    const suggestion = await generateSuggestion(user.id, id, sid);
    return NextResponse.json({ suggestion });
  });
}