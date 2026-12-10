import { expect, type Page } from '@playwright/test';

export const e2ePassword = 'senha-e2e-123';

export function uniqueEmail(): string {
  return `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

export function words(count: number, prefix: string): string {
  return Array.from({ length: count }, (_, index) => `${prefix}${index}`).join(' ');
}

export async function registerAndLogin(page: Page): Promise<string> {
  const email = uniqueEmail();
  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Nome').fill('Pessoa E2E');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(e2ePassword);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/login\?registered=1/);

  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(e2ePassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
  return email;
}

export async function saveSection(page: Page, tab: string, content: string): Promise<void> {
  await page.getByRole('button', { name: tab, exact: true }).click();
  await page.getByLabel('Escreva o conteúdo desta seção').fill(content);
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
}

export async function createArticle(
  page: Page,
  title: string,
  type: 'Artigo completo' | 'Resumo expandido' = 'Resumo expandido',
): Promise<void> {
  await page.getByRole('link', { name: 'Novo artigo' }).click();
  await expect(page).toHaveURL(/\/app\/articles\/new$/);
  await page.waitForLoadState('networkidle');
  await page.getByRole('radio', { name: type }).check();
  await page.getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Criar artigo' }).click();
  await expect(page).toHaveURL(/\/app\/articles\/(?!new$)[a-z0-9]+$/);
  await page.waitForLoadState('networkidle');
}