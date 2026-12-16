/**
 * Comandos da barra de intervenção, da tabela periódica e do desfazer/refazer.
 * Usam a API do store da cena (frente D); a frase e o "antes → depois" vêm de
 * `lastEvent`. Botões e atalhos de teclado chamam as mesmas funções.
 */
import { focusedAtom } from '../scene/derived';
import type { Particle } from '../scene/types';
import { useSceneStore } from '../state/sceneStore';

export const PARTICLE_LABEL: Record<Particle, { one: string; plural: string }> = {
  proton: { one: 'próton', plural: 'prótons' },
  neutron: { one: 'nêutron', plural: 'nêutrons' },
  electron: { one: 'elétron', plural: 'elétrons' },
};

function focusedAtomId(): string | null {
  return focusedAtom(useSceneStore.getState().scene)?.id ?? null;
}

export function changeParticle(particle: Particle, delta: 1 | -1) {
  const atomId = focusedAtomId();
  if (!atomId) return;
  useSceneStore.getState().dispatch({ type: delta > 0 ? 'add-particle' : 'remove-particle', atomId, particle });
}

/** Carrega o átomo neutro (Z prótons, N nêutrons, Z elétrons). Entra no histórico. */
export function loadElement(Z: number, N: number) {
  const atomId = focusedAtomId();
  if (!atomId) return;
  useSceneStore.getState().dispatch({ type: 'load-element', atomId, Z, N });
}

export const undoIntervention = () => useSceneStore.getState().undo();
export const redoIntervention = () => useSceneStore.getState().redo();
