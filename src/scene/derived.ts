/**
 * Derivados da cena: chamam physics/ com os dados de data/.
 * Memorizados por (Z, N, elétrons): o mesmo átomo dá sempre o mesmo objeto.
 */
import { getElement, lookupNuclide } from '../data';
import { deriveIdentity, type AtomIdentity } from '../physics/identity';
import type { Atom, Scene } from './types';

const identityCache = new Map<string, AtomIdentity>();

export function atomIdentity(atom: Pick<Atom, 'protons' | 'neutrons' | 'electrons'>): AtomIdentity {
  const key = `${atom.protons}-${atom.neutrons}-${atom.electrons}`;
  let id = identityCache.get(key);
  if (!id) {
    id = deriveIdentity({
      protons: atom.protons,
      neutrons: atom.neutrons,
      electrons: atom.electrons,
      element: atom.protons >= 1 ? getElement(atom.protons) : null,
      nuclide: atom.protons + atom.neutrons > 0 ? lookupNuclide(atom.protons, atom.neutrons) : { kind: 'unavailable' },
    });
    identityCache.set(key, id);
  }
  return id;
}

export function focusedAtom(scene: Scene): Atom | null {
  return scene.atoms.find((a) => a.id === scene.focusedAtomId) ?? null;
}

/**
 * Orbital a desenhar (Fase 1): só o caso hidrogenoide de 1 elétron no estado
 * fundamental, que é exato. Vários elétrons: frente B (Fase 3).
 */
export type OrbitalToRender = { n: number; l: number; m: number; Z: number; nature: 'exact' };

export function orbitalsToRender(atom: Atom): OrbitalToRender[] {
  if (atom.protons >= 1 && atom.electrons === 1 && !atom.excitation) {
    return [{ n: 1, l: 0, m: 0, Z: atom.protons, nature: 'exact' }];
  }
  return [];
}
