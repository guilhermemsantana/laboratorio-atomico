/**
 * Histórico de intervenções (decisão D4: ações + snapshot após cada ação).
 * Puro e independente do Zustand, para ser testado e salvo diretamente.
 */
import { reduce } from '../scene/reducer';
import { describeAction } from '../scene/phrases';
import type { Action, Scene } from '../scene/types';

export interface RecordedAction {
  action: Action;
  /** Instante ISO em que a ação foi feita. */
  at: string;
  /** Frase gerada ("Adicionar um próton transformou hidrogênio-1 em hélio-2"). */
  phrase: string;
}

export interface History {
  initialScene: Scene;
  entries: RecordedAction[];
  /** snapshots[i] = cena após entries[i]. */
  snapshots: Scene[];
  /** Quantas ações estão aplicadas (0 = cena inicial). Desfazer/refazer só move o cursor. */
  cursor: number;
}

export function createHistory(initialScene: Scene): History {
  return { initialScene, entries: [], snapshots: [], cursor: 0 };
}

export function currentScene(h: History): Scene {
  return h.cursor === 0 ? h.initialScene : h.snapshots[h.cursor - 1]!;
}

/** Aplica a ação. Se ela não muda nada, o histórico fica igual (mesma referência). */
export function applyAction(h: History, action: Action, at: string): History {
  const before = currentScene(h);
  const after = reduce(before, action);
  if (after === before) return h;
  const entry: RecordedAction = { action, at, phrase: describeAction(before, after, action) };
  // Ação nova depois de desfazer descarta o "futuro".
  return {
    ...h,
    entries: [...h.entries.slice(0, h.cursor), entry],
    snapshots: [...h.snapshots.slice(0, h.cursor), after],
    cursor: h.cursor + 1,
  };
}

export const canUndo = (h: History) => h.cursor > 0;
export const canRedo = (h: History) => h.cursor < h.entries.length;
export const undo = (h: History): History => (canUndo(h) ? { ...h, cursor: h.cursor - 1 } : h);
export const redo = (h: History): History => (canRedo(h) ? { ...h, cursor: h.cursor + 1 } : h);

/** Reaplica as ações desde a cena inicial (teste de consistência com os snapshots). */
export function replay(h: History): Scene {
  return h.entries.slice(0, h.cursor).reduce((scene, e) => reduce(scene, e.action), h.initialScene);
}
