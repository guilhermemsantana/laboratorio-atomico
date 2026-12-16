/** Frases em português que descrevem o efeito de cada ação (linha do tempo e barra de intervenção). */
import { atomIdentity } from './derived';
import type { Action, Scene } from './types';

const particleName = { proton: 'um próton', neutron: 'um nêutron', electron: 'um elétron' } as const;

export function describeAction(before: Scene, after: Scene, action: Action): string {
  const a0 = before.atoms.find((a) => a.id === action.atomId);
  const a1 = after.atoms.find((a) => a.id === action.atomId);
  if (!a0 || !a1) return 'Ação sem efeito.';
  if (before === after) return 'Ação sem efeito: não é possível neste estado.';
  const from = atomIdentity(a0).label;
  const to = atomIdentity(a1).label;
  const change = from === to ? `manteve ${to}` : `transformou ${from} em ${to}`;
  switch (action.type) {
    case 'add-particle':
      return `Adicionar ${particleName[action.particle]} ${change}.`;
    case 'remove-particle':
      return `Remover ${particleName[action.particle]} ${change}.`;
    case 'load-element':
      return `Carregado: ${to}.`;
    case 'excite-electron':
      return `Um elétron foi excitado para n = ${action.excitation.to.n}.`;
    case 'relax-electron':
      return `O elétron voltou ao estado fundamental emitindo um fóton de ${action.emittedPhoton.wavelengthNm.toFixed(2)} nm.`;
    case 'decay':
      return `Decaimento ${action.mode}: ${change}.`;
  }
}
