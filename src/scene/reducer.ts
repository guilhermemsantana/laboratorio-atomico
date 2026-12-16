/**
 * Redutor puro: (cena, ação) → nova cena. Nunca altera a cena recebida.
 * Ações impossíveis (ex.: remover próton de Z = 0) devolvem a MESMA cena
 * (mesma referência), e quem despacha pode avisar o usuário.
 */
import { MAX_Z, type Action, type Atom, type Scene } from './types';

function updateAtom(scene: Scene, atomId: string, fn: (a: Atom) => Atom | null): Scene {
  let changed = false;
  const atoms = scene.atoms.map((a) => {
    if (a.id !== atomId) return a;
    const next = fn(a);
    if (next === null || next === a) return a;
    changed = true;
    return next;
  });
  return changed ? { ...scene, atoms } : scene;
}

const field = { proton: 'protons', neutron: 'neutrons', electron: 'electrons' } as const;

export function reduce(scene: Scene, action: Action): Scene {
  switch (action.type) {
    case 'add-particle':
      return updateAtom(scene, action.atomId, (a) => {
        if (action.particle === 'proton' && a.protons >= MAX_Z) return null;
        const k = field[action.particle];
        return { ...a, [k]: a[k] + 1 };
      });
    case 'remove-particle':
      return updateAtom(scene, action.atomId, (a) => {
        const k = field[action.particle];
        if (a[k] <= 0) return null;
        // Remover um elétron enquanto há excitação: desfaz a excitação (simplificação documentada).
        const excitation = action.particle === 'electron' ? null : a.excitation;
        return { ...a, [k]: a[k] - 1, excitation };
      });
    case 'load-element':
      return updateAtom(scene, action.atomId, (a) => {
        if (!Number.isInteger(action.Z) || action.Z < 1 || action.Z > MAX_Z || action.N < 0) return null;
        return { ...a, protons: action.Z, neutrons: action.N, electrons: action.Z, excitation: null };
      });
    case 'excite-electron':
      return updateAtom(scene, action.atomId, (a) => (a.electrons > 0 ? { ...a, excitation: action.excitation } : null));
    case 'relax-electron':
      return updateAtom(scene, action.atomId, (a) => (a.excitation ? { ...a, excitation: null } : null));
    case 'decay':
      return updateAtom(scene, action.atomId, (a) => {
        // Mudança no núcleo; os elétrons ficam (o átomo vira um íon até se reequilibrar).
        switch (action.mode) {
          case 'alpha':
            return a.protons >= 2 && a.neutrons >= 2 ? { ...a, protons: a.protons - 2, neutrons: a.neutrons - 2 } : null;
          case 'beta-minus':
            return a.neutrons >= 1 && a.protons < MAX_Z ? { ...a, protons: a.protons + 1, neutrons: a.neutrons - 1 } : null;
          case 'beta-plus':
            return a.protons >= 1 ? { ...a, protons: a.protons - 1, neutrons: a.neutrons + 1 } : null;
          case 'electron-capture':
            return a.protons >= 1 && a.electrons >= 1
              ? { ...a, protons: a.protons - 1, neutrons: a.neutrons + 1, electrons: a.electrons - 1, excitation: null }
              : null;
        }
      });
  }
}
