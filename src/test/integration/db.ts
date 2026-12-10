import { PrismaClient } from '@prisma/client';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL não definida. Copie .env.example para .env e suba o banco com npm run db:up.',
  );
}

export const testDb = new PrismaClient({
  datasources: { db: { url: testDatabaseUrl } },
});

export async function resetDatabase(): Promise<void> {
  await testDb.$executeRawUnsafe(
    'TRUNCATE TABLE "AiUsage", "AISuggestion", "ArticleVersion", "Reference", "Section", "Article", "User" RESTART IDENTITY CASCADE',
  );
}
