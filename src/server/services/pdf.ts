import 'server-only';

import { join } from 'node:path';

import PDFDocument from 'pdfkit';

import { SECTION_LABELS, type SectionKind } from '@/lib/domain/sections';
import { formatReferences, type ReferenceFormatInput } from '@/lib/format/abnt';
import { slugify } from '@/lib/format/slug';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

import { getArticle } from './articles';

const FONT_DIR = join(process.cwd(), 'src', 'server', 'pdf', 'fonts');
const FONT_REGULAR = join(FONT_DIR, 'Tinos-Regular.ttf');
const FONT_BOLD = join(FONT_DIR, 'Tinos-Bold.ttf');

const CONTENT_KINDS: SectionKind[] = [
  'ABSTRACT',
  'INTRODUCTION',
  'METHODOLOGY',
  'RESULTS',
  'CONCLUSION',
];

export type PdfInput = {
  title: string;
  authorName: string;
  sections: readonly { kind: SectionKind; content: string }[];
  references: readonly ReferenceFormatInput[];
};

export function renderPdf(input: PdfInput): Promise<Buffer> {
  const document = new PDFDocument({
    size: 'A4',
    margins: { top: 70, bottom: 70, left: 70, right: 70 },
    bufferPages: true,
    info: {
      Title: input.title,
      Author: input.authorName,
      Subject: 'SciWrite',
    },
  });

  document.registerFont('Tinos', FONT_REGULAR);
  document.registerFont('Tinos-Bold', FONT_BOLD);

  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    document.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.on('error', reject);
  });

  document
    .font('Tinos-Bold')
    .fontSize(16)
    .fillColor('#111111')
    .text(input.title, { align: 'center' });

  document
    .moveDown(0.4)
    .font('Tinos')
    .fontSize(10)
    .fillColor('#555555')
    .text(input.authorName, { align: 'center' });

  document.moveDown(1.5);

  for (const kind of CONTENT_KINDS) {
    const section = input.sections.find((candidate) => candidate.kind === kind);
    if (!section || section.content.trim() === '') continue;

    document
      .font('Tinos-Bold')
      .fontSize(12)
      .fillColor('#111111')
      .text(SECTION_LABELS[kind].toUpperCase());

    document
      .moveDown(0.35)
      .font('Tinos')
      .fontSize(12)
      .fillColor('#111111')
      .text(section.content, { align: 'justify', lineGap: 6, paragraphGap: 8 });

    document.moveDown(0.8);
  }

  const formattedReferences = formatReferences(input.references);
  if (formattedReferences.length > 0) {
    document
      .font('Tinos-Bold')
      .fontSize(12)
      .fillColor('#111111')
      .text(SECTION_LABELS.REFERENCES.toUpperCase());
    document.moveDown(0.35);

    const left = document.page.margins.left;
    const width = document.page.width - left - document.page.margins.right;
    for (const reference of formattedReferences) {
      document
        .font('Tinos')
        .fontSize(12)
        .fillColor('#111111')
        .text(reference, left + 18, document.y, { width, indent: -18, lineGap: 4 });
      document.moveDown(0.5);
    }
  }

  const range = document.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index += 1) {
    document.switchToPage(index);
    document
      .font('Tinos')
      .fontSize(9)
      .fillColor('#555555')
      .text(`Página ${index + 1}`, 70, document.page.height - 50, {
        width: document.page.width - 140,
        align: 'center',
        lineBreak: false,
      });
  }

  document.end();
  return finished;
}

export async function generatePdf(
  userId: string,
  articleId: string,
): Promise<{ buffer: Buffer; filename: string }> {
  const detail = await getArticle(userId, articleId);

  if (detail.article.status !== 'COMPLETED' || !detail.completion.complete) {
    throw new AppError(
      'ARTICLE_NOT_COMPLETE',
      'Somente artigos concluídos podem ser exportados.',
      422,
      { issues: detail.completion.issues },
    );
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true },
  });

  const buffer = await renderPdf({
    title: detail.article.title,
    authorName: user.name,
    sections: detail.sections,
    references: detail.references,
  });

  return {
    buffer,
    filename: `${slugify(detail.article.title)}.pdf`,
  };
}