import { add, count, expect, notice, remove, test, title } from './fixtures';

test.describe('intervir no átomo', () => {
  test('adicionar um próton transforma hidrogênio em íon de hélio', async ({ app }) => {
    await add(app, 'próton');
    await expect(title(app)).toHaveText('Íon hélio He⁺');
    await expect(count(app, 'prótons')).toHaveText('2');
    await expect(notice(app)).toContainText('Hidrogênio-1');
    await expect(notice(app)).toContainText('Íon hélio He⁺');
    await expect(notice(app)).toContainText(/hidrogênio em hélio/);
  });

  test('montar o hélio-4 neutro partícula por partícula', async ({ app }) => {
    await add(app, 'próton');
    await add(app, 'elétron');
    await expect(title(app)).toHaveText('Hélio-2');
    await add(app, 'nêutron');
    await add(app, 'nêutron');
    await expect(title(app)).toHaveText('Hélio-4');
    await expect(count(app, 'nêutrons')).toHaveText('2');
  });

  test('isótopos e íons do hidrogênio', async ({ app }) => {
    await add(app, 'nêutron');
    await expect(title(app)).toHaveText('Hidrogênio-2');
    await add(app, 'elétron');
    await expect(title(app)).toHaveText('Íon hidreto H⁻');
    await remove(app, 'elétron');
    await remove(app, 'elétron');
    await expect(title(app)).toHaveText('Núcleo de hidrogênio-2, sem elétrons');
    await expect(app.getByRole('button', { name: 'Remover um elétron', exact: true })).toBeDisabled();
  });

  test('sem prótons: nêutron livre', async ({ app }) => {
    await remove(app, 'elétron');
    await remove(app, 'próton');
    await add(app, 'nêutron');
    await expect(title(app)).toHaveText('Nêutron livre');
    await expect(app.getByRole('button', { name: 'Remover um próton', exact: true })).toBeDisabled();
  });

  test('atalhos de teclado: P, N, M adicionam; com Shift removem', async ({ app }) => {
    await app.keyboard.press('p');
    await expect(count(app, 'prótons')).toHaveText('2');
    await app.keyboard.press('n');
    await expect(count(app, 'nêutrons')).toHaveText('1');
    await app.keyboard.press('m');
    await expect(title(app)).toHaveText('Hélio-3');
    await app.keyboard.press('Shift+M');
    await expect(count(app, 'elétrons')).toHaveText('1');
    await app.keyboard.press('Shift+P');
    await expect(title(app)).toHaveText('Hidrogênio-2');
  });
});
