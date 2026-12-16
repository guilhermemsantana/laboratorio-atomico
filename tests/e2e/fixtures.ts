/**
 * Base comum dos testes de interface: abre o app, espera a cena 3D e falha o
 * teste se aparecer erro no console ou exceção não tratada na página.
 */
import { test as base, expect, type Page } from '@playwright/test';

export const test = base.extend<{ app: Page }>({
  app: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`exceção: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });

    await page.goto('/');
    await expect(page.locator('canvas')).toBeVisible();
    await expect(title(page)).toHaveText('Hidrogênio-1');

    await provide(page);

    expect(errors, 'erros no console da página').toEqual([]);
  },
});

export { expect };

/** Título com o nome do átomo/íon (cabeçalho). */
export const title = (page: Page) => page.getByRole('heading', { level: 1 });

/** Contador de partículas na barra de intervenção. */
export const count = (page: Page, plural: 'prótons' | 'nêutrons' | 'elétrons') =>
  page.locator(`output[aria-label^="${plural}:"]`);

export const add = (page: Page, one: 'próton' | 'nêutron' | 'elétron') =>
  page.getByRole('button', { name: `Adicionar um ${one}`, exact: true }).click();

export const remove = (page: Page, one: 'próton' | 'nêutron' | 'elétron') =>
  page.getByRole('button', { name: `Remover um ${one}`, exact: true }).click();

/** Frase da última mudança (abaixo dos botões). */
export const notice = (page: Page) => page.locator('.intervention-notice');
