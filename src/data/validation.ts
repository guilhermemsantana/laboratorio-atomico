/**
 * Validação dos dados embarcados (usada pelo script data:validate e pelos testes).
 * Retorna a lista de problemas encontrados; lista vazia = dados válidos.
 */
import { ConstantsFileSchema, ElementsFileSchema, NuclidesFileSchema, type DatasetHeader } from './schema';

type Raw = { elements: unknown; nuclides: unknown; constants: unknown };

/** Percorre o objeto e coleta todo `source` usado por valores `Sourced`. */
function collectSourceIds(node: unknown, out: Set<string>): void {
  if (Array.isArray(node)) node.forEach((n) => collectSourceIds(n, out));
  else if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (typeof obj.source === 'string' && 'value' in obj) out.add(obj.source);
    for (const [k, v] of Object.entries(obj)) if (k !== 'header') collectSourceIds(v, out);
  }
}

function checkSources(file: string, header: DatasetHeader, body: unknown, errors: string[]): void {
  const declared = new Set(header.sources.map((s) => s.id));
  const used = new Set<string>();
  collectSourceIds(body, used);
  for (const id of used) if (!declared.has(id)) errors.push(`${file}: fonte "${id}" usada mas não declarada no cabeçalho`);
  for (const id of declared) if (!used.has(id)) errors.push(`${file}: fonte "${id}" declarada mas nunca usada`);
}

export function validateDatasets(raw: Raw): string[] {
  const errors: string[] = [];

  const el = ElementsFileSchema.safeParse(raw.elements);
  const nu = NuclidesFileSchema.safeParse(raw.nuclides);
  const co = ConstantsFileSchema.safeParse(raw.constants);
  for (const [name, r] of [['elements.json', el], ['nuclides.json', nu], ['constants.json', co]] as const) {
    if (!r.success) errors.push(...r.error.issues.map((i) => `${name}: ${i.path.join('.')}: ${i.message}`));
  }
  if (!el.success || !nu.success || !co.success) return errors;

  // Elementos: os 118, em ordem, símbolos únicos.
  const elements = el.data.elements;
  if (elements.length !== 118) errors.push(`elements.json: esperados 118 elementos, há ${elements.length}`);
  elements.forEach((e, i) => {
    if (e.Z !== i + 1) errors.push(`elements.json: posição ${i} tem Z=${e.Z} (esperado ${i + 1})`);
    const w = e.standardAtomicWeight?.value;
    // O valor abreviado ± sua incerteza precisa encostar no intervalo (ex.: Tl: 204,38 ± 0,01 e [204,382; 204,385]).
    const tol = (w?.conventionalUncertainty ?? 5e-4) + 1e-9;
    if (w?.interval && !(w.interval[0] <= w.conventional + tol && w.conventional - tol <= w.interval[1])) {
      errors.push(`elements.json: Z=${e.Z} valor convencional fora do intervalo`);
    }
  });
  const symbols = new Set(elements.map((e) => e.symbol));
  if (symbols.size !== elements.length) errors.push('elements.json: símbolos repetidos');
  checkSources('elements.json', el.data.header, el.data.elements, errors);

  // Nuclídeos: únicos, faixas plausíveis, abundâncias somando ~100 %.
  const seen = new Set<string>();
  const abundanceByZ = new Map<number, number>();
  for (const n of nu.data.nuclides) {
    const key = `${n.Z}-${n.N}`;
    if (seen.has(key)) errors.push(`nuclides.json: nuclídeo repetido Z=${n.Z} N=${n.N}`);
    seen.add(key);
    if (n.Z + n.N === 0) errors.push('nuclides.json: nuclídeo com A = 0');
    const mass = n.atomicMassU?.value;
    if (mass !== undefined && Math.abs(mass - (n.Z + n.N)) > 0.5) {
      errors.push(`nuclides.json: Z=${n.Z} N=${n.N} massa ${mass} u longe de A=${n.Z + n.N}`);
    }
    const ab = n.naturalAbundancePercent?.value.value;
    if (ab !== undefined && ab !== null) abundanceByZ.set(n.Z, (abundanceByZ.get(n.Z) ?? 0) + ab);
    if (n.halfLife?.value.kind === 'stable' && n.decayModes && n.decayModes.value.length > 0) {
      errors.push(`nuclides.json: Z=${n.Z} N=${n.N} estável mas com modos de decaimento`);
    }
  }
  for (const [Z, sum] of abundanceByZ) {
    if (Math.abs(sum - 100) > 1) errors.push(`nuclides.json: abundâncias de Z=${Z} somam ${sum.toFixed(3)} % (esperado ≈ 100 %)`);
  }
  for (const Z of nu.data.completeCoverageZ) {
    if (!nu.data.nuclides.some((n) => n.Z === Z)) errors.push(`nuclides.json: cobertura completa declarada para Z=${Z} sem nuclídeos`);
  }
  checkSources('nuclides.json', nu.data.header, nu.data.nuclides, errors);

  // Consistência cruzada (plano, seção 9.1): a média das massas isotópicas (IAEA), ponderada pelas
  // abundâncias, deve cair dentro do valor abreviado do CIAAW ± sua incerteza. Usamos o abreviado porque
  // as abundâncias da IAEA são anteriores às revisões de 2024 do CIAAW (Gd, Lu).
  const weighted = new Map<number, { sum: number; ab: number }>();
  for (const n of nu.data.nuclides) {
    const ab = n.naturalAbundancePercent?.value.value;
    const m = n.atomicMassU?.value;
    if (ab === undefined || ab === null || m === undefined) continue;
    const acc = weighted.get(n.Z) ?? { sum: 0, ab: 0 };
    acc.sum += ab * m;
    acc.ab += ab;
    weighted.set(n.Z, acc);
  }
  for (const e of elements) {
    const w = e.standardAtomicWeight?.value;
    const acc = weighted.get(e.Z);
    if (!w || !acc || w.conventionalUncertainty === undefined || w.conventionalUncertainty === null) continue;
    const mean = acc.sum / acc.ab;
    if (Math.abs(mean - w.conventional) > w.conventionalUncertainty + 1e-9) {
      errors.push(
        `elements.json: Z=${e.Z} massa padrão ${w.conventional} ± ${w.conventionalUncertainty} não bate com a média isotópica ${mean.toFixed(6)}`,
      );
    }
  }

  // Constantes: fontes declaradas.
  const constDeclared = new Set(co.data.header.sources.map((s) => s.id));
  for (const [k, c] of Object.entries(co.data.constants)) {
    if (!constDeclared.has(c.source)) errors.push(`constants.json: ${k} usa fonte não declarada "${c.source}"`);
  }

  return errors;
}
