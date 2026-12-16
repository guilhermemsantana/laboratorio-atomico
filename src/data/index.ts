/**
 * Acesso tipado aos dados científicos embarcados.
 * Os JSON são gerados por `npm run data:build`; não edite à mão.
 */
import elementsJson from './elements.json';
import nuclidesJson from './nuclides.json';
import constantsJson from './constants.json';
import type { ConstantsFile, Element, ElementsFile, Nuclide, NuclidesFile, Source } from './schema';

export type { Element, Nuclide, Source, Sourced, DecayMode } from './schema';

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
