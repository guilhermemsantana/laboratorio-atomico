/**
 * Histórico de intervenções (decisão D4: ações + snapshot após cada ação).
 * Puro e independente do Zustand, para ser testado e salvo diretamente.
 *
 * - Desfazer/refazer só movem o cursor (instantâneo).
 * - Ação nova depois de desfazer descarta o "futuro", como em editores.
 * - Ação sem efeito (o redutor devolve a mesma cena) não entra no histórico.
 * - Só intervenções científicas entram (D5): câmera e modos ficam de fora.
 */
import { reduce } from '../scene/reducer';
import { describeChange } from '../scene/phrases';
import type { Action, Scene } from '../scene/types';

export interface RecordedAction {
  action: Action;
  /** Instante ISO em que a ação foi feita. */
  at: string;
  /** Frase gerada ("Adicionar um próton transformou hidrogênio em hélio. A carga passou a +1."). */
  phrase: string;
  /** Rótulo do átomo antes da ação (para o "antes/depois" da barra). */
  before: string;
  /** Rótulo do átomo depois da ação. */
  after: string;
}

export interface History {
  initialScene: Scene;
  entries: RecordedAction[];
  /** snapshots[i] = cena após entries[i]. */
  snapshots: Scene[];
  /** Quantas ações estão aplicadas (0 = cena inicial). */
  cursor: number;
}

export function createHistory(initialScene: Scene): History {
  return { initialScene, entries: [], snapshots: [], cursor: 0 };
}

/** Cena após `cursor` ações (0 = cena inicial). */
export function sceneAt(h: History, cursor: number): Scene {
  return cursor === 0 ? h.initialScene : h.snapshots[cursor - 1]!;
}

export function currentScene(h: History): Scene {
  return sceneAt(h, h.cursor);
}

/** Aplica a ação. Se ela não muda nada, o histórico fica igual (mesma referência). */
export function applyAction(h: History, action: Action, at: string): History {
  const before = currentScene(h);
  const after = reduce(before, action);
  if (after === before) return h;
  const entry: RecordedAction = { action, at, ...describeChange(before, after, action) };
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

/**
 * Pula para depois de `cursor` ações (0 = início), sem apagar nada:
 * base da linha do tempo clicável. Fora do intervalo, fica igual.
 */
export function goTo(h: History, cursor: number): History {
  if (!Number.isInteger(cursor) || cursor < 0 || cursor > h.entries.length || cursor === h.cursor) return h;
  return { ...h, cursor };
}

/** A ação que o próximo "desfazer" vai reverter (para tooltip "Desfazer: …"). */
export const nextUndo = (h: History): RecordedAction | null => (canUndo(h) ? h.entries[h.cursor - 1]! : null);
/** A ação que o próximo "refazer" vai reaplicar. */
export const nextRedo = (h: History): RecordedAction | null => (canRedo(h) ? h.entries[h.cursor]! : null);

/** Item da linha do tempo do experimento atual. */
export interface TimelineItem {
  /** Posição do cursor depois desta ação (1, 2, …); `goTo(h, step)` volta para cá. */
  step: number;
  entry: RecordedAction;
  /** false = ação desfeita, ainda disponível para refazer. */
  applied: boolean;
  /** true = é a última ação aplicada (onde a cena está agora). */
  current: boolean;
}

export function timeline(h: History): TimelineItem[] {
  return h.entries.map((entry, i) => ({ step: i + 1, entry, applied: i < h.cursor, current: i === h.cursor - 1 }));
}

/** Reaplica as ações desde a cena inicial (teste de consistência com os snapshots). */
export function replay(h: History): Scene {
  return h.entries.slice(0, h.cursor).reduce((scene, e) => reduce(scene, e.action), h.initialScene);
}

/**
 * Forma serializável do histórico (base do arquivo salvo da Fase 4):
 * sem snapshots, que são reconstruídos ao restaurar.
 */
export interface SerializedHistory {
  initialScene: Scene;
  entries: RecordedAction[];
  cursor: number;
}

export function serializeHistory(h: History): SerializedHistory {
  return { initialScene: h.initialScene, entries: h.entries, cursor: h.cursor };
}

export class HistoryRestoreError extends Error {}

/**
 * Reconstrói o histórico reaplicando as ações. Mantém frases e instantes
 * gravados. Falha se alguma ação não tiver efeito (arquivo inconsistente).
 */
export function restoreHistory(data: SerializedHistory): History {
  const snapshots: Scene[] = [];
  let scene = data.initialScene;
  data.entries.forEach((e, i) => {
    const next = reduce(scene, e.action);
    if (next === scene) throw new HistoryRestoreError(`A ação ${i + 1} do histórico não tem efeito na cena salva.`);
    snapshots.push(next);
    scene = next;
  });
  if (!Number.isInteger(data.cursor) || data.cursor < 0 || data.cursor > data.entries.length) {
    throw new HistoryRestoreError(`Posição do histórico inválida: ${data.cursor}.`);
  }
  return { initialScene: data.initialScene, entries: data.entries, snapshots, cursor: data.cursor };
}
