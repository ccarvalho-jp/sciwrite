import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { createArticle, registerAndLogin } from './helpers';

async function expectNoSeriousA11yViolations(page: Page, context: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const violations = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );
  expect(violations, `${context}: ${JSON.stringify(violations, null, 2)}`).toEqual([]);
}

async function expectNoHorizontalOverflow(page: Page, context: string): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${context} tem overflow horizontal`).toBeLessThanOrEqual(1);
}

test('@a11y login, registro e navegação por teclado', async ({ page }) => {
  await page.goto('/login');
  await expectNoSeriousA11yViolations(page, 'login');

  await page.getByLabel('E-mail').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Senha')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeFocused();

  await page.goto('/register');
  await expectNoSeriousA11yViolations(page, 'registro');
});

test('@a11y dashboard, editor, modal, versões e mobile', async ({ page }) => {
  test.setTimeout(180_000);
  await registerAndLogin(page);
  await expectNoSeriousA11yViolations(page, 'dashboard');
  await expectNoHorizontalOverflow(page, 'dashboard');

  await createArticle(page, 'Artigo de Acessibilidade');
  const articleId = page.url().split('/').pop();
  expect(articleId).toBeTruthy();
  await expectNoSeriousA11yViolations(page, 'editor');
  await expectNoHorizontalOverflow(page, 'editor');

  const trigger = page.getByRole('button', { name: 'Sugerir com IA' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Revisar sugestão' });
  await expect(dialog).toBeVisible();
  await expectNoSeriousA11yViolations(page, 'modal de IA');

  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press('Tab');
    const inside = await dialog.evaluate((node) => node.contains(document.activeElement));
    expect(inside, 'foco saiu do modal').toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await page.goto(`/app/articles/${articleId}/versions`);
  await expectNoSeriousA11yViolations(page, 'versões');
  await expectNoHorizontalOverflow(page, 'versões');

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/app/articles/${articleId}`);
  await expectNoHorizontalOverflow(page, 'editor em 360px');
  await page.getByRole('button', { name: 'Sugerir com IA' }).click();
  await expectNoHorizontalOverflow(page, 'modal em 360px');
  await expectNoSeriousA11yViolations(page, 'modal em 360px');
});