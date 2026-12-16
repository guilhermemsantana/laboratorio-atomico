/**
 * Acesso tipado aos dados científicos embarcados.
 * Os JSON são gerados por `npm run data:build`; não edite à mão.
 */
import elementsJson from './elements.json';
import nuclidesJson from './nuclides.json';
import constantsJson from './constants.json';
import type { ConstantsFile, Element, ElementsFile, Nuclide, NuclidesFile, Source } from './schema';

export type { Element, ElementCategory, Nuclide, Source, Sourced, DecayMode } from './schema';

export const elementsFile = elementsJson as ElementsFile;
export const nuclidesFile = nuclidesJson as NuclidesFile;
export const constantsFile = constantsJson as ConstantsFile;

const nuclideIndex = new Map<string, Nuclide>(nuclidesFile.nuclides.map((n) => [`${n.Z}-${n.N}`, n]));
const completeCoverage = new Set(nuclidesFile.completeCoverageZ);

/** Elemento de número atômico Z, ou null se Z estiver fora de 1–118. */
export function getElement(Z: number): Element | null {
  return elementsFile.elements[Z - 1] ?? null;
}

/**
 * Busca um nuclídeo.
 *  - `found`: está nos dados;
 *  - `not-observed`: os dados deste Z são completos e este (Z, N) não está neles;
 *  - `unavailable`: não temos dados suficientes para afirmar nada.
 */
export type NuclideLookup =
  | { kind: 'found'; nuclide: Nuclide }
  | { kind: 'not-observed' }
  | { kind: 'unavailable' };

export function lookupNuclide(Z: number, N: number): NuclideLookup {
  const n = nuclideIndex.get(`${Z}-${N}`);
  if (n) return { kind: 'found', nuclide: n };
  return completeCoverage.has(Z) ? { kind: 'not-observed' } : { kind: 'unavailable' };
}

/**
 * Isótopo "mais comum" de um elemento (decisão D7), para carregar ao clicar na tabela:
 *  1. o de maior abundância natural;
 *  2. sem abundância natural, o de maior meia-vida conhecida (`reason: "longest-half-life"`;
 *     a interface diz "elemento sem isótopos estáveis; mostrando o de vida mais longa");
 *  3. sem nenhum dos dois, null: "dado indisponível". Nunca estimamos N pela massa.
 * Meias-vidas publicadas só como limite (seconds = null) não entram na comparação.
 */
export type MostAbundantNuclide = { nuclide: Nuclide; reason: 'natural-abundance' | 'longest-half-life' };

const nuclidesByZ = new Map<number, Nuclide[]>();
for (const n of nuclidesFile.nuclides) {
  const list = nuclidesByZ.get(n.Z) ?? [];
  list.push(n);
  nuclidesByZ.set(n.Z, list);
}

export function mostAbundantNuclide(Z: number): MostAbundantNuclide | null {
  const list = nuclidesByZ.get(Z) ?? [];
  let best: Nuclide | null = null;
  let bestAb = -1;
  for (const n of list) {
    const ab = n.naturalAbundancePercent?.value.value ?? null;
    if (ab !== null && ab > bestAb) {
      best = n;
      bestAb = ab;
    }
  }
  if (best) return { nuclide: best, reason: 'natural-abundance' };

  let bestSeconds = -1;
  for (const n of list) {
    const hl = n.halfLife?.value;
    const seconds = hl?.kind === 'radioactive' ? hl.seconds : null;
    if (seconds !== null && seconds > bestSeconds) {
      best = n;
      bestSeconds = seconds;
    }
  }
  return best ? { nuclide: best, reason: 'longest-half-life' } : null;
}

/** Todas as fontes declaradas, sem repetição (para a página "Fontes e limitações"). */
export function allSources(): { source: Source; usedIn: string[] }[] {
  const map = new Map<string, { source: Source; usedIn: string[] }>();
  const add = (file: string, sources: Source[]) => {
    for (const s of sources) {
      const entry = map.get(s.id) ?? { source: s, usedIn: [] };
      entry.usedIn.push(file);
      map.set(s.id, entry);
    }
  };
  add('Elementos', elementsFile.header.sources);
  add('Isótopos', nuclidesFile.header.sources);
  add('Constantes físicas', constantsFile.header.sources);
  return [...map.values()];
}

export function sourceById(id: string): Source | null {
  return allSources().find((s) => s.source.id === id)?.source ?? null;
}

export const DATA_VERSION = elementsFile.header.dataVersion;
