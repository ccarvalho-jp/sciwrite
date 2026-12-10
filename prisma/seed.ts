import { hash } from 'bcryptjs';
import { ArticleType, Prisma, PrismaClient, SectionKind, VersionSource } from '@prisma/client';

const prisma = new PrismaClient();

const SECTION_KINDS: SectionKind[] = [
  SectionKind.TITLE,
  SectionKind.ABSTRACT,
  SectionKind.INTRODUCTION,
  SectionKind.METHODOLOGY,
  SectionKind.RESULTS,
  SectionKind.CONCLUSION,
  SectionKind.REFERENCES,
];

const TOKEN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

function countWords(text: string): number {
  return text.normalize('NFC').match(TOKEN)?.length ?? 0;
}

function readDemoConfig() {
  const name = process.env.SEED_DEMO_NAME?.trim();
  const email = process.env.SEED_DEMO_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_DEMO_PASSWORD;
  const title = process.env.SEED_DEMO_ARTICLE_TITLE?.trim() || 'Artigo de demonstração';

  if (!name || !email || !password) {
    return null;
  }

  if (password.length < 8 || password.length > 72) {
    throw new Error('SEED_DEMO_PASSWORD deve ter entre 8 e 72 caracteres.');
  }

  return { name, email, password, title };
}

async function main() {
  const demo = readDemoConfig();

  if (!demo) {
    console.log('Seed demo ignorado: defina SEED_DEMO_NAME, SEED_DEMO_EMAIL e SEED_DEMO_PASSWORD.');
    return;
  }

  const user =
    (await prisma.user.findUnique({ where: { email: demo.email } })) ??
    (await prisma.user.create({
      data: {
        name: demo.name,
        email: demo.email,
        passwordHash: await hash(demo.password, 12),
      },
    }));

  const existingArticle = await prisma.article.findFirst({
    where: { userId: user.id },
    select: { id: true },
  });

  if (existingArticle) {
    console.log(`Seed demo já aplicado para ${user.email}.`);
    return;
  }

  const sections = SECTION_KINDS.map((kind) => ({
    kind,
    content: kind === SectionKind.TITLE ? demo.title : '',
    wordCount: kind === SectionKind.TITLE ? countWords(demo.title) : 0,
  }));

  const totalWords = sections.reduce((total, section) => total + section.wordCount, 0);

  const snapshot: Prisma.InputJsonValue = {
    schemaVersion: 1,
    capturedAt: new Date().toISOString(),
    article: { type: ArticleType.EXPANDED, status: 'DRAFT' },
    sections,
    references: [],
    totals: { words: totalWords, references: 0 },
  };

  await prisma.article.create({
    data: {
      userId: user.id,
      type: ArticleType.EXPANDED,
      sections: { create: sections },
      versions: {
        create: {
          versionNumber: 1,
          source: VersionSource.INITIAL,
          snapshot,
        },
      },
    },
  });

  console.log(`Seed demo aplicado para ${user.email}.`);
}

main()
  .catch((error: unknown) => {
    console.error('Falha no seed demo:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
