/**
 * Liga a cena à física: orbital de referência das esferas e dos eixos para um
 * átomo da cena. Memorizado por (Z, elétrons), pois só a configuração importa.
 */
import { atomIdentity } from '../scene/derived';
import type { Atom } from '../scene/types';
import { referenceShell, type ReferenceShell } from '../physics/referenceShell';

const cache = new Map<string, ReferenceShell | null>();

export function referenceShellOf(atom: Pick<Atom, 'protons' | 'neutrons' | 'electrons'>): ReferenceShell | null {
  const key = `${atom.protons}-${atom.electrons}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const conf = atomIdentity(atom).configuration;
  const ref = conf.kind === 'ok' ? referenceShell(atom.protons, conf.configuration.subshells) : null;
  cache.set(key, ref);
  return ref;
}

/** Hidrogênio 1s: referência dos eixos quando o átomo em foco não tem nuvem (núcleo nu, sem átomo...). */
export const FALLBACK_REFERENCE: ReferenceShell = referenceShell(1, [{ n: 1, l: 0, electrons: 1 }])!;
