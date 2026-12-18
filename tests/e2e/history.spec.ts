import { add, count, expect, notice, test, title } from './fixtures';

const undoButton = (app: import('@playwright/test').Page) => app.getByRole('button', { name: 'Desfazer', exact: true });
const redoButton = (app: import('@playwright/test').Page) => app.getByRole('button', { name: 'Refazer', exact: true });

test.describe('desfazer e refazer', () => {
  test('começa sem nada para desfazer ou refazer', async ({ app }) => {
    await expect(undoButton(app)).toBeDisabled();
    await expect(redoButton(app)).toBeDisabled();
  });

  test('botões: desfazer volta passo a passo; refazer reaplica', async ({ app }) => {
    await add(app, 'próton');
    await add(app, 'elétron');
    await expect(title(app)).toHaveText('Hélio-2');

    await undoButton(app).click();
    await expect(title(app)).toHaveText('Íon hélio He⁺');
    await expect(notice(app)).toContainText('Desfeito:');
    await undoButton(app).click();
    await expect(title(app)).toHaveText('Hidrogênio-1');
    await expect(undoButton(app)).toBeDisabled();

    await redoButton(app).click();
    await expect(title(app)).toHaveText('Íon hélio He⁺');
    await expect(notice(app)).toContainText('Refeito:');
    await redoButton(app).click();
    await expect(title(app)).toHaveText('Hélio-2');
    await expect(redoButton(app)).toBeDisabled();
  });

  test('atalhos: Ctrl/⌘+Z desfaz, Ctrl/⌘+Shift+Z refaz', async ({ app }) => {
    await add(app, 'nêutron');
    await expect(title(app)).toHaveText('Hidrogênio-2');
    await app.keyboard.press('ControlOrMeta+z');
    await expect(title(app)).toHaveText('Hidrogênio-1');
    await app.keyboard.press('ControlOrMeta+Shift+z');
    await expect(title(app)).toHaveText('Hidrogênio-2');
  });

  test('trocar de elemento entra no histórico e pode ser desfeito', async ({ app }) => {
    await add(app, 'nêutron');
    await app.keyboard.press('t');
    await app.getByRole('dialog', { name: 'Tabela periódica' }).getByRole('button', { name: 'Oxigênio, número atômico 8' }).click();
    await expect(title(app)).toHaveText('Oxigênio-16');

    await undoButton(app).click();
    await expect(title(app)).toHaveText('Hidrogênio-2');
    await expect(count(app, 'nêutrons')).toHaveText('1');
  });

  test('ação nova depois de desfazer descarta o que podia ser refeito', async ({ app }) => {
    await add(app, 'próton');
    await undoButton(app).click();
    await expect(redoButton(app)).toBeEnabled();

    await add(app, 'nêutron');
    await expect(title(app)).toHaveText('Hidrogênio-2');
    await expect(redoButton(app)).toBeDisabled();
  });
});
