/**
 * Store "cena": o que é ciência. Entra no desfazer/refazer e no arquivo salvo.
 *
 * API para a interface (frente C):
 *   const dispatch = useSceneStore((s) => s.dispatch);
 *   const result = dispatch({ type: 'add-particle', atomId, particle: 'proton' });
 *   // result.ok → result.entry.phrase / before / after; senão result.reason
 *   useSceneStore((s) => s.undo)(); useSceneStore((s) => s.redo)();
 *   useSceneStore(selectCanUndo); useSceneStore(selectUndoLabel); useSceneStore(selectTimeline)
 *   useSceneStore((s) => s.lastEvent)   // última mudança, para a barra de intervenção
 *
 * Os seletores que montam listas são memorizados pelo objeto `history`, para
 * não causar re-render a cada chamada.
 */
import { create } from 'zustand';
import { createInitialScene } from '../scene/initial';
import { explainRejection } from '../scene/phrases';
import type { Action, Scene } from '../scene/types';
import {
  applyAction,
  canRedo,
  canUndo,
  createHistory,
  currentScene,
  goTo,
  nextRedo,
  nextUndo,
  redo,
  restoreHistory,
  timeline,
  undo,
  type History,
  type RecordedAction,
  type SerializedHistory,
  type TimelineItem,
} from './history';

export type DispatchResult = { ok: true; entry: RecordedAction } | { ok: false; reason: string };

/**
 * Última coisa que aconteceu com a cena, para a barra de intervenção mostrar
 * "antes → depois" e a frase. Não é salva nem entra no histórico.
 */
export type SceneEvent =
  | { kind: 'do' | 'undo' | 'redo'; entry: RecordedAction }
  | { kind: 'jump'; cursor: number }
  | { kind: 'rejected'; action: Action; reason: string };

interface SceneState {
  history: History;
  scene: Scene;
  lastEvent: SceneEvent | null;
  /** Aplica uma intervenção. Ação sem efeito não entra no histórico e devolve o motivo. */
  dispatch: (action: Action) => DispatchResult;
  /** Desfaz a última ação aplicada; devolve-a, ou null se não havia. */
  undo: () => RecordedAction | null;
  /** Refaz a próxima ação desfeita; devolve-a, ou null se não havia. */
  redo: () => RecordedAction | null;
  /** Vai para depois de `cursor` ações (0 = início do experimento). */
  goTo: (cursor: number) => void;
  /** Recomeça do zero: histórico vazio e cena inicial (ou a cena dada). Nada é herdado. */
  reset: (initialScene?: Scene) => void;
  /** Substitui o histórico por um salvo (Fase 4). Lança HistoryRestoreError se inconsistente. */
  restore: (data: SerializedHistory) => void;
}

export function createSceneState(initialScene: Scene = createInitialScene()): Pick<SceneState, 'history' | 'scene' | 'lastEvent'> {
  const history = createHistory(initialScene);
  return { history, scene: currentScene(history), lastEvent: null };
}

const withHistory = (history: History) => ({ history, scene: currentScene(history) });

export const useSceneStore = create<SceneState>()((set, get) => ({
  ...createSceneState(),

  dispatch: (action) => {
    const s = get();
    const history = applyAction(s.history, action, new Date().toISOString());
    if (history === s.history) {
      const reason = explainRejection(s.scene, action);
      set({ lastEvent: { kind: 'rejected', action, reason } });
      return { ok: false, reason };
    }
    const entry = history.entries[history.cursor - 1]!;
    set({ ...withHistory(history), lastEvent: { kind: 'do', entry } });
    return { ok: true, entry };
  },

  undo: () => {
    const entry = nextUndo(get().history);
    if (!entry) return null;
    set((s) => ({ ...withHistory(undo(s.history)), lastEvent: { kind: 'undo', entry } }));
    return entry;
  },

  redo: () => {
    const entry = nextRedo(get().history);
    if (!entry) return null;
    set((s) => ({ ...withHistory(redo(s.history)), lastEvent: { kind: 'redo', entry } }));
    return entry;
  },

  goTo: (cursor) => {
    const history = goTo(get().history, cursor);
    if (history !== get().history) set({ ...withHistory(history), lastEvent: { kind: 'jump', cursor } });
  },

  reset: (initialScene) => set(createSceneState(initialScene)),

  restore: (data) => set({ ...withHistory(restoreHistory(data)), lastEvent: null }),
}));

// ---- Seletores ----

export const selectCanUndo = (s: SceneState) => canUndo(s.history);
export const selectCanRedo = (s: SceneState) => canRedo(s.history);

/** Texto do tooltip do botão desfazer: "Desfazer: Adicionar um próton…" ou null. */
export const selectUndoLabel = (s: SceneState) => {
  const e = nextUndo(s.history);
  return e ? `Desfazer: ${e.phrase}` : null;
};
export const selectRedoLabel = (s: SceneState) => {
  const e = nextRedo(s.history);
  return e ? `Refazer: ${e.phrase}` : null;
};

let timelineCache: { history: History; items: TimelineItem[] } | null = null;
/** Linha do tempo do experimento atual (memorizada por histórico). */
export const selectTimeline = (s: SceneState): TimelineItem[] => {
  if (timelineCache?.history !== s.history) timelineCache = { history: s.history, items: timeline(s.history) };
  return timelineCache.items;
};
