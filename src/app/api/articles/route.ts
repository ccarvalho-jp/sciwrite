import { NextResponse } from 'next/server';

import { createArticleSchema } from '@/lib/validation/articles';
import { createArticle, listArticles } from '@/server/services/articles';
import {
  assertSameOrigin,
  handleApi,
  readJson,
  requireUser,
  validationError,
} from '@/server/http';

export async function GET() {
  return handleApi(async () => {
    const user = await requireUser();
    return NextResponse.json({ articles: await listArticles(user.id) });
  });
}

export async function POST(request: Request) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);

    const parsed = createArticleSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw validationError(parsed.error.issues[0]?.message);
    }

    const article = await createArticle(user.id, parsed.data);
    return NextResponse.json({ article }, { status: 201 });
  });
}