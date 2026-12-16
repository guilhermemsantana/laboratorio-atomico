import type { Atom, Scene } from './types';

/** Id fixo do primeiro átomo: garante que "novo experimento" seja idêntico a um app recém-aberto. */
export const FIRST_ATOM_ID = 'atom-1';

export function createAtom(id: string, protons: number, neutrons: number, electrons: number): Atom {
  return { id, position: [0, 0, 0], orientation: [0, 0, 0, 1], protons, neutrons, electrons, excitation: null };
}

/** Cena inicial: um átomo de hidrogênio-1 neutro na origem. */
export function createInitialScene(): Scene {
  return { atoms: [createAtom(FIRST_ATOM_ID, 1, 0, 1)], bonds: [], focusedAtomId: FIRST_ATOM_ID };
}
