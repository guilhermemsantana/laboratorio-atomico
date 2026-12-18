import { count, expect, test, title } from './fixtures';

test.describe('trocar de elemento pela tabela periódica', () => {
  test('clicar no carbono carrega o carbono-12 neutro', async ({ app }) => {
    await app.getByRole('button', { name: 'Tabela', exact: true }).click();
    const dialog = app.getByRole('dialog', { name: 'Tabela periódica' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: /, número atômico \d+$/ })).toHaveCount(118);

    await dialog.getByRole('button', { name: 'Carbono, número atômico 6' }).click();
    await expect(dialog).toBeHidden();
    await expect(title(app)).toHaveText('Carbono-12');
    await expect(count(app, 'prótons')).toHaveText('6');
    await expect(count(app, 'nêutrons')).toHaveText('6');
    await expect(count(app, 'elétrons')).toHaveText('6');
  });

  test('busca por nome, símbolo e número, com Enter', async ({ app }) => {
    const search = app.getByRole('searchbox', { name: /Buscar elemento/ });
    const dialog = app.getByRole('dialog', { name: 'Tabela periódica' });

    await app.keyboard.press('t');
    await expect(dialog).toBeVisible();
    await search.fill('sódio');
    await search.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(title(app)).toHaveText('Sódio-23');

    await app.keyboard.press('t');
    await search.fill('Fe');
    await search.press('Enter');
    await expect(title(app)).toHaveText('Ferro-56');

    await app.keyboard.press('t');
    await search.fill('79');
    await search.press('Enter');
    await expect(title(app)).toHaveText('Ouro-197');
  });

  test('depois de escolher com Enter, o foco sai da tabela e os atalhos voltam a funcionar', async ({ app }) => {
    const dialog = app.getByRole('dialog', { name: 'Tabela periódica' });
    await app.keyboard.press('t');
    await expect(dialog).toBeVisible();
    await app.getByRole('searchbox', { name: /Buscar elemento/ }).fill('Li');
    await app.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(title(app)).toHaveText('Lítio-7');

    // Se o foco ficar no campo de busca escondido, o app ignora as teclas de atalho.
    const focusInsideDialog = await app.evaluate(() => Boolean(document.activeElement?.closest('dialog')));
    expect(focusInsideDialog, 'o foco ficou dentro da tabela fechada').toBe(false);

    await app.keyboard.press('p');
    await expect(title(app)).toHaveText('Íon berílio Be⁺');
  });

  test('fechar a tabela com Esc ou com o botão também devolve os atalhos', async ({ app }) => {
    const dialog = app.getByRole('dialog', { name: 'Tabela periódica' });
    const search = app.getByRole('searchbox', { name: /Buscar elemento/ });
    const focusInsideDialog = () => app.evaluate(() => Boolean(document.activeElement?.closest('dialog')));

    await app.keyboard.press('t');
    await app.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(await focusInsideDialog(), 'foco dentro da tabela depois do Esc').toBe(false);
    await app.keyboard.press('n');
    await expect(title(app)).toHaveText('Hidrogênio-2');

    await app.getByRole('button', { name: 'Tabela', exact: true }).click();
    await search.fill('ne');
    await dialog.getByRole('button', { name: 'Fechar' }).click();
    await expect(dialog).toBeHidden();
    expect(await focusInsideDialog(), 'foco dentro da tabela depois de Fechar').toBe(false);
    await app.keyboard.press('ControlOrMeta+z');
    await expect(title(app)).toHaveText('Hidrogênio-1');
  });

  test('busca sem resultado avisa e não muda o átomo', async ({ app }) => {
    await app.keyboard.press('t');
    const dialog = app.getByRole('dialog', { name: 'Tabela periódica' });
    await app.getByRole('searchbox', { name: /Buscar elemento/ }).fill('xyzw');
    await expect(dialog.getByText('Nenhum elemento encontrado.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Fechar' }).click();
    await expect(dialog).toBeHidden();
    await expect(title(app)).toHaveText('Hidrogênio-1');
  });

  test('elemento sem isótopo estável carrega o de vida mais longa (tecnécio)', async ({ app }) => {
    await app.keyboard.press('t');
    await app.getByRole('dialog', { name: 'Tabela periódica' }).getByRole('button', { name: 'Tecnécio, número atômico 43' }).click();
    await expect(title(app)).toHaveText(/^Tecnécio-\d+$/);
    await expect(count(app, 'prótons')).toHaveText('43');
    await expect(count(app, 'elétrons')).toHaveText('43');
  });
});
