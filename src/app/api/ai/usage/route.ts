import { NextResponse } from 'next/server';

import { getQuota } from '@/server/services/quota';
import { handleApi, requireUser } from '@/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleApi(async () => {
    const user = await requireUser();
    return NextResponse.json(await getQuota(user.id));
  });
}