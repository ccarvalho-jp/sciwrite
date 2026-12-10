import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { createArticle, registerAndLogin, saveSection, words } from './helpers';

test('fluxo principal: artigo, IA mock, conclusão e PDF', async ({ page }) => {
  test.setTimeout(180_000);
  await registerAndLogin(page);

  await createArticle(page, 'Artigo E2E de Pesquisa');

  await saveSection(page, 'Resumo', words(100, 'resumo'));
  await saveSection(page, 'Introdução', words(144, 'introducao'));
  await saveSection(page, 'Metodologia', words(50, 'metodologia'));
  await saveSection(page, 'Resultados', words(50, 'resultado'));
  await saveSection(page, 'Conclusão', words(50, 'conclusao'));

  await page.getByRole('button', { name: 'Referências', exact: true }).click();
  await page.getByLabel('Autor (SOBRENOME, Nome)').fill('SILVA, João');
  await page.getByLabel('Ano').fill('2024');
  await page.getByLabel('Título').fill('Livro de Referência');
  await page.getByLabel('Editora').fill('Editora E2E');
  await page.getByRole('button', { name: 'Adicionar referência' }).click();
  await expect(
    page.getByText('SILVA, João. Livro de Referência. Editora E2E, 2024.'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Introdução', exact: true }).click();
  await page.getByRole('button', { name: 'Sugerir com IA' }).click();
  const dialog = page.getByRole('dialog', { name: 'Revisar sugestão' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('processado localmente pelo Ollama')).toBeVisible();
  await expect(dialog.locator('pre')).toContainText('"model"');
  await dialog.getByRole('button', { name: 'Confirmar e gerar' }).click();
  await expect(page.getByText('Sugerido pela IA')).toBeVisible();
  await page.getByRole('button', { name: 'Aceitar', exact: true }).click();
  await expect(page.getByLabel('Escreva o conteúdo desta seção')).toHaveValue(/mock/);

  await saveSection(page, 'Introdução', words(144, 'introducao-revisada'));

  await page.getByRole('button', { name: 'Concluir artigo' }).click();
  await expect(page.getByText('Status: Concluído')).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar PDF' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  const path = await download.path();
  expect(path).not.toBeNull();
  const buffer = readFileSync(path as string);
  expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');

  if (process.env.UPDATE_SCREENSHOT === '1') {
    await page.screenshot({ path: 'docs/screenshot.png', fullPage: true });
  }

  await page.getByRole('link', { name: 'Versões' }).click();
  await expect(page).toHaveURL(/\/app\/articles\/[a-z0-9]+\/versions$/);
  await expect(page.getByText('Versão 2')).toBeVisible();
  await expect(page.getByText('Aceite de IA')).toBeVisible();

  await page.getByRole('button', { name: /Versão 1/ }).click();
  await expect(page.getByText('Sem conteúdo nesta versão').first()).toBeVisible();
  await page.getByRole('button', { name: 'Reverter para esta versão' }).click();
  await page.getByRole('button', { name: 'Confirmar reversão' }).click();
  await expect(page.getByText(/Reversão concluída/)).toBeVisible();
  const version3 = page.getByRole('button', { name: /Versão 3/ });
  await expect(version3).toBeVisible();
  await expect(version3).toContainText('Reversão');

  await page.getByRole('link', { name: 'Voltar ao editor', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/articles\/[a-z0-9]+$/);
  await expect(page.getByText('Status: Rascunho')).toBeVisible();
});