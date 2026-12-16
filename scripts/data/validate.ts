/**
 * npm run data:validate
 * Valida os JSON de src/data/ contra os esquemas e faz checagens cruzadas.
 * Roda no CI e antes de `npm run build`. Falha (código 1) se algo estiver errado.
 */
import { join } from 'node:path';
import { OUT_DIR, readJson } from './lib';
import { validateDatasets } from '../../src/data/validation';

const errors = validateDatasets({
  elements: readJson(join(OUT_DIR, 'elements.json')),
  nuclides: readJson(join(OUT_DIR, 'nuclides.json')),
  constants: readJson(join(OUT_DIR, 'constants.json')),
});

if (errors.length > 0) {
  console.error(`Dados inválidos (${errors.length} problema(s)):`);
  for (const e of errors) console.error(`  • ${e}`);
  process.exit(1);
}
console.log('Dados válidos: esquemas, fontes declaradas, faixas e consistência cruzada OK.');
